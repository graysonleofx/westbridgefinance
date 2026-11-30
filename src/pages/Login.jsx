import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Lock, Eye, EyeOff, ShieldAlert, Headphones } from 'lucide-react';
import BankPageHeader from '@/components/BankPageHeader';
import SecurityPinField from '@/components/SecurityPinField';
import supabase, { createTemporarySupabaseClient } from '@/lib/supabaseClient';
import { useToast } from '@/hooks/use-toast';

const Login = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [showLoginPin, setShowLoginPin] = useState(false);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [isPinProcessing, setIsPinProcessing] = useState(false);
  const [showRestrictionDialog, setShowRestrictionDialog] = useState(false);
  const [loginPin, setLoginPin] = useState('');
  const [loginPinConfirm, setLoginPinConfirm] = useState('');
  const [transferPin, setTransferPin] = useState('');
  const [transferPinConfirm, setTransferPinConfirm] = useState('');
  const [pinStatus, setPinStatus] = useState({ login_pin_set: false, transfer_pin_set: false });
  const [formData, setFormData] = useState({
    emailOrPhone: '',
    password: ''
  });
  const [user, setUser] = useState(null);
  const pendingAuthClient = useRef(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [userSession, setUserSession] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (email, password) => {
    if (!email || !password) {
      // Handle empty fields
      toast({ description: 'Please fill in all fields', duration: 4000 });
      document.getElementById('login-button').disabled = false;
      document.getElementById('login-button').innerText = 'Log In Securely';
      
      return;
    }
    if (password.length < 8) {
      toast({ description: 'Password must be at least 8 characters long', duration: 4000 });
      document.getElementById('login-button').disabled = false;
      document.getElementById('login-button').innerText = 'Log In Securely';

      return;
    }

    document.getElementById('login-button').disabled = true;

    document.getElementById('login-button').innerText = 'Logging in...';

    const { error: existingSessionError } = await supabase.auth.signOut({ scope: 'local' });
    if (existingSessionError && existingSessionError.name !== 'AuthSessionMissingError') {
      toast({ title: 'Unable to start sign in', description: existingSessionError.message, variant: 'destructive' });
      document.getElementById('login-button').disabled = false;
      document.getElementById('login-button').innerText = 'Log In Securely';
      return;
    }

    const temporaryClient = createTemporarySupabaseClient();
    const { data, error } = await temporaryClient.auth.signInWithPassword({
      email,
      password
    });

    const user = data?.user

    if(user) {
      pendingAuthClient.current = temporaryClient;
      const { data: account, error: accountError } = await temporaryClient
        .from('accounts')
        .select('status')
        .eq('id', user.id)
        .maybeSingle();

      if (accountError || !account || account.status === 'blocked') {
        const { error: signOutError } = await temporaryClient.auth.signOut();
        pendingAuthClient.current = null;
        if (signOutError) {
          console.error('Failed to sign out user after account access check:', signOutError);
        }

        localStorage.removeItem('userSession');
        const isBlocked = account?.status === 'blocked';
        const description = isBlocked
          ? 'This account is restricted. Please contact the support team and report the issue.'
          : accountError
            ? `Unable to verify your account status: ${accountError.message}`
            : 'Unable to verify your account. Please contact the support team.';

        if (isBlocked) {
          setShowRestrictionDialog(true);
        } else {
          toast({
            title: 'Account Verification Failed',
            description,
            variant: 'destructive'
          });
        }
        document.getElementById('login-button').disabled = false;
        document.getElementById('login-button').innerText = 'Log In Securely';
        return;
      }

      setUser(user);
      const { data: currentPinStatus, error: pinStatusError } = await temporaryClient.rpc('get_account_pin_status');
      if (pinStatusError || !currentPinStatus) {
        await temporaryClient.auth.signOut();
        pendingAuthClient.current = null;
        toast({
          title: 'Unable to verify PIN setup',
          description: pinStatusError?.message || 'Please try again.',
          variant: 'destructive',
        });
        document.getElementById('login-button').disabled = false;
        document.getElementById('login-button').innerText = 'Log In Securely';
        return;
      }
      setPinStatus(currentPinStatus);
      setLoginPin('');
      setShowPinSetup(!currentPinStatus.login_pin_set || !currentPinStatus.transfer_pin_set);
      setShowLoginPin(currentPinStatus.login_pin_set && currentPinStatus.transfer_pin_set);
    } else {
      const errorMsg = error?.message || "Unknown error occurred";
      toast({ description: errorMsg, duration: 4000 });
      setErrorMessage(errorMsg);
      if (error?.message?.includes("User not found")) {
        // Handle user not found error
        setErrorMessage("User not found. Please check your email or phone number.");
        document.getElementById('login-button').disabled = false;
        document.getElementById('login-button').innerText = 'Log In Securely';
        navigate('/open-account');
      } else if (error?.message?.includes("Invalid login credentials")) {
        setErrorMessage("Invalid login credentials. Please try again.");
        document.getElementById('login-button').disabled = false;
        document.getElementById('login-button').innerText = 'Log In Securely';
        navigate('/login');
      }
    }

    if (error) {
      toast({ description: 'Login failed. Please check your credentials.', duration: 4000 });
      document.getElementById('login-button').disabled = false;
      document.getElementById('login-button').innerText = 'Log In Securely';
      return;
    }

    document.getElementById('login-button').disabled = false;
    document.getElementById('login-button').innerText = 'Log In Securely';

  };

  const finishLogin = async () => {
    const temporaryClient = pendingAuthClient.current;
    if (!temporaryClient) {
      toast({ description: 'Your sign-in session expired. Please sign in again.', variant: 'destructive' });
      return;
    }

    const { data: { session }, error: sessionError } = await temporaryClient.auth.getSession();
    if (sessionError || !session) {
      toast({ title: 'Unable to complete sign in', description: sessionError?.message || 'Please sign in again.', variant: 'destructive' });
      await temporaryClient.auth.signOut();
      pendingAuthClient.current = null;
      return;
    }

    const { data: authData, error: setSessionError } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    if (setSessionError || !authData.user) {
      toast({ title: 'Unable to complete sign in', description: setSessionError?.message || 'Please try again.', variant: 'destructive' });
      await temporaryClient.auth.signOut();
      pendingAuthClient.current = null;
      return;
    }

    const authenticatedUser = authData.user || user;
    pendingAuthClient.current = null;
    localStorage.setItem('userSession', JSON.stringify(authenticatedUser));
    setUser(authenticatedUser);
    setUserSession(authenticatedUser);
    toast({ description: 'Login successful! Redirecting to dashboard...', duration: 4000 });
    setShowLoginPin(false);
    setShowPinSetup(false);
    setTimeout(() => navigate('/dashboard'), 200);
  };

  const handlePinSetup = async () => {
    if (!pinStatus.login_pin_set && !/^\d{6}$/.test(loginPin)) {
      toast({ description: 'Enter a 6-digit login PIN.', variant: 'destructive' });
      return;
    }
    if (!pinStatus.login_pin_set && loginPin !== loginPinConfirm) {
      toast({ description: 'Login PIN entries do not match.', variant: 'destructive' });
      return;
    }
    if (!pinStatus.transfer_pin_set && !/^\d{4}$/.test(transferPin)) {
      toast({ description: 'Enter a 4-digit transfer PIN.', variant: 'destructive' });
      return;
    }
    if (!pinStatus.transfer_pin_set && transferPin !== transferPinConfirm) {
      toast({ description: 'Transfer PIN entries do not match.', variant: 'destructive' });
      return;
    }
    if (!pinStatus.login_pin_set && !pinStatus.transfer_pin_set && loginPin === transferPin) {
      toast({ description: 'Choose different login and transfer PINs.', variant: 'destructive' });
      return;
    }

    setIsPinProcessing(true);
    try {
      const temporaryClient = pendingAuthClient.current;
      if (!temporaryClient) throw new Error('Your sign-in session expired. Please sign in again.');
      const { error } = await temporaryClient.rpc('set_missing_account_pins', {
        p_login_pin: pinStatus.login_pin_set ? null : loginPin,
        p_transfer_pin: pinStatus.transfer_pin_set ? null : transferPin,
      });
      if (error) throw error;

      setPinStatus({ login_pin_set: true, transfer_pin_set: true });
      setLoginPin('');
      setLoginPinConfirm('');
      setTransferPin('');
      setTransferPinConfirm('');
      await finishLogin();
    } catch (error) {
      toast({ title: 'Unable to set your PINs', description: error?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setIsPinProcessing(false);
    }
  };

  const handleLoginPinSubmit = async () => {
    if (!/^\d{6}$/.test(loginPin)) {
      toast({ description: 'Enter your 6-digit login PIN.', variant: 'destructive' });
      return;
    }
    if (!user) {
      toast({ description: 'Your sign-in session is missing. Please sign in again.', variant: 'destructive' });
      setShowLoginPin(false);
      return;
    }

    setIsPinProcessing(true);
    try {
      const temporaryClient = pendingAuthClient.current;
      if (!temporaryClient) throw new Error('Your sign-in session expired. Please sign in again.');
      const { data, error } = await temporaryClient.rpc('verify_login_pin', { p_pin: loginPin });
      if (error) throw error;
      if (data?.locked) {
        setLoginPin('');
        toast({ title: 'PIN temporarily locked', description: 'Too many incorrect attempts. Try again in 15 minutes or contact support.', variant: 'destructive' });
        return;
      }
      if (data?.not_configured) {
        setPinStatus({ ...pinStatus, login_pin_set: false });
        setShowLoginPin(false);
        setShowPinSetup(true);
        return;
      }
      if (!data?.verified) {
        setLoginPin('');
        toast({ description: 'Incorrect PIN. Please try again.', variant: 'destructive' });
        return;
      }
      setLoginPin('');
      await finishLogin();
    } catch (error) {
      toast({ title: 'Unable to verify PIN', description: error?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setIsPinProcessing(false);
    }
  };

  useEffect(() => {
    const session = localStorage.getItem('userSession');
    if (session) {
      setUserSession(JSON.parse(session));
    }
  }, [])

  return (
    <div className="alturas-page alturas-auth-page">
      <BankPageHeader page="login" />
      <main className="alturas-page-content alturas-auth-layout">
          <Card className="alturas-auth-panel">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl text-primary">Welcome Back</CardTitle>
              <CardDescription>Sign in to West Bridge Finance</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={ (e) => {
                e.preventDefault();
                handleSubmit(formData.emailOrPhone, formData.password);
              }} className="space-y-4">
                <div>
                  <Label htmlFor="emailOrPhone">Email or Phone</Label>
                  <Input
                    id="emailOrPhone"
                    name="emailOrPhone"
                    type="text"
                    required
                    value={formData.emailOrPhone}
                    onChange={handleInputChange}
                    placeholder="Enter your email or phone"
                  />
                </div>

                <div>
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={formData.password}
                      onChange={handleInputChange}
                      placeholder="Enter your password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="alturas-security-note flex items-center space-x-2 text-sm text-muted-foreground bg-secondary p-3 rounded-lg">
                  <Lock className="w-4 h-4" />
                  <span>Your connection is encrypted and secure</span>
                </div>

                <Button type="submit" variant="hero" className="alturas-primary-button w-full" size="lg" id="login-button">
                  Log In Securely
                </Button>
              </form>

              <div className="mt-6 space-y-4">
                <div className="text-center">
                  <Button variant="link" className="text-sm" onClick={() => navigate('/forgot-password')}>
                    Forgot Password?
                  </Button>
                </div>
                
                <div className="text-center border-t pt-4">
                  <p className="text-sm text-muted-foreground mb-2">
                    Don't have an account?
                  </p>
                  <Button 
                    variant="outline" 
                    className="alturas-outline-button w-full"
                    onClick={() => navigate('/open-account')}
                  >
                    Create Account
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
      </main>

      {/* Account restriction dialog */}
      <Dialog open={showRestrictionDialog} onOpenChange={setShowRestrictionDialog}>
        <DialogContent className="alturas-auth-dialog overflow-hidden p-0 sm:max-w-md">
          <div className="bg-destructive/5 px-6 pb-5 pt-7 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlert className="h-7 w-7" aria-hidden="true" />
            </div>
            <DialogHeader className="items-center space-y-2">
              <DialogTitle className="text-xl">Account restricted</DialogTitle>
              <DialogDescription className="max-w-sm text-center leading-relaxed">
                This account is currently restricted and cannot sign in. Please contact our support team and report this issue for assistance.
              </DialogDescription>
            </DialogHeader>
          </div>
          <DialogFooter className="flex-col gap-2 px-6 pb-6 sm:flex-col sm:space-x-0">
            <Button
              className="w-full"
              onClick={() => {
                setShowRestrictionDialog(false);
                navigate('/contact');
              }}
            >
              <Headphones className="mr-2 h-4 w-4" aria-hidden="true" />
              Contact Support
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => setShowRestrictionDialog(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showPinSetup}
        onOpenChange={(open) => {
          setShowPinSetup(open);
          if (!open) {
            pendingAuthClient.current = null;
            setUser(null);
            setLoginPin('');
            setTransferPin('');
          }
        }}
      >
        <DialogContent className="alturas-auth-dialog sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set up your security PINs</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            <p className="text-sm text-muted-foreground">
              {pinStatus.login_pin_set || pinStatus.transfer_pin_set
                ? 'Finish setting up the PINs needed to protect sign-in and transactions.'
                : 'Create a 6-digit login PIN and a separate 4-digit transfer PIN.'}
            </p>
            {!pinStatus.login_pin_set && (
              <>
                <SecurityPinField id="setup-login-pin" label="Create login PIN" value={loginPin} onChange={setLoginPin} />
                <SecurityPinField id="setup-login-pin-confirm" label="Confirm login PIN" value={loginPinConfirm} onChange={setLoginPinConfirm} />
              </>
            )}
            {!pinStatus.transfer_pin_set && (
              <>
                <SecurityPinField id="setup-transfer-pin" label="Create transfer PIN" length={4} value={transferPin} onChange={setTransferPin} />
                <SecurityPinField id="setup-transfer-pin-confirm" label="Confirm transfer PIN" length={4} value={transferPinConfirm} onChange={setTransferPinConfirm} />
              </>
            )}
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>PINs are hashed on the server and never saved in browser storage.</span>
            </div>
            <Button className="alturas-primary-button w-full" disabled={isPinProcessing} onClick={handlePinSetup}>
              {isPinProcessing ? 'Saving PINs...' : 'Save PINs & Continue'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showLoginPin}
        onOpenChange={(open) => {
          setShowLoginPin(open);
          if (!open) {
            pendingAuthClient.current = null;
            setUser(null);
            setLoginPin('');
          }
        }}
      >
        <DialogContent className="alturas-auth-dialog sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enter your login PIN</DialogTitle>
          </DialogHeader>
          <div className="login-pin-verification-content">
            <p className="text-sm text-muted-foreground">
              Confirm your identity with your 6-digit PIN to continue to your dashboard.
            </p>
            <SecurityPinField id="login-security-pin" label="Login PIN" value={loginPin} onChange={setLoginPin} />
            <Button className="alturas-primary-button w-full" disabled={loginPin.length !== 6 || isPinProcessing} onClick={handleLoginPinSubmit}>
              {isPinProcessing ? 'Verifying...' : 'Verify & Login'}
            </Button>
            <Button variant="link" className="text-sm text-primary" onClick={() => navigate('/contact')}>
              Forgot your PIN? Contact support
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Login;