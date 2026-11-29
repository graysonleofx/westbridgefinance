import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Lock, Eye, EyeOff, CheckCircle } from 'lucide-react';
import SecurityPinField from '@/components/SecurityPinField';
import BankPageHeader from '@/components/BankPageHeader';
import supabase from '../lib/supabaseClient';
import {useToast} from '@/hooks/use-toast';

const OpenAccount = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    nationalId: '',
    password: '',
    confirmPassword: '',
    referralCode: ''
  });
  const [securityPins, setSecurityPins] = useState({
    loginPin: '',
    confirmLoginPin: '',
    transferPin: '',
    confirmTransferPin: '',
  });
  const [pinSetupOpen, setPinSetupOpen] = useState(false);
  const [pinSetupSubmitting, setPinSetupSubmitting] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const [generatedAccountNumber, setGeneratedAccountNumber] = useState('');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const generateAccountNumber = () => {
    return '3032' + Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Password validations
    if (formData.password !== formData.confirmPassword) {
      toast({ title: "Error", description: "Passwords do not match", variant: "destructive" });
      return;
    }
    if (formData.password.length < 8) {
      toast({ title: "Error", description: "Password must be at least 8 characters", variant: "destructive" });
      return;
    }
    // Required fields
    if (!formData.fullName || !formData.email || !formData.phone || !formData.dateOfBirth) {
      toast({ title: "Error", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }

    document.getElementById('openAccountButton').disabled = true;
    document.getElementById('openAccountButton').innerText = 'Creating Account...';

    try {
      // Create Supabase Auth user
      const { data, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.confirmPassword
      });

      if (authError) {
        console.error('Exception:', authError.message);
        if (authError?.error) console.error('Inner error:', JSON.stringify(authError.error, null, 2));
        if (authError.message.includes('already registered')) {
          throw new Error('Email is already registered');
        } else {
          console.error('Auth error:', authError);
          throw new Error('Failed to create account');
        }
      };

      const user = data?.user;
      if (!user) throw new Error('User not returned from Supabase auth');

      // Generate account number and default balances
      const accountNumber = generateAccountNumber();
      setGeneratedAccountNumber(accountNumber);

      const checkingBalance = parseFloat(formData.checking_account_balance) || 0;
      const savingsBalance = parseFloat(formData.savings_account_balance) || 0;

      // Insert into accounts table
      const { error: accountError } = await supabase.from('accounts').insert([{
        id: user.id, // ensure column type is uuid or text
        full_name: formData.fullName,
        email: formData.email,
        phone: formData.phone,
        date_of_birth: formData.dateOfBirth,
        national_id: formData.nationalId || null,
        account_number: accountNumber,
        referral_code: formData.referralCode || null,
        checking_account_balance: checkingBalance,
        savings_account_balance: savingsBalance,
        balance: checkingBalance + savingsBalance
      }]);

      if (accountError) throw accountError;

      // Store referral info if provided
      if (formData.referralCode) {
        localStorage.setItem('referralUsed', formData.referralCode);
      }

      setPinSetupOpen(true);
    } catch (err) {
      console.error('Exception:', err);
      if (err?.error) console.error('Inner error:', JSON.stringify(err.error, null, 2));
      toast({
        title: "Error",
        description: err.message || 'Database error saving new user',
        variant: "destructive"
      });
    } finally {
      document.getElementById('openAccountButton').disabled = false;
      document.getElementById('openAccountButton').innerText = 'Open Account';
    }
  };  

  const handleSaveSecurityPins = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(securityPins.loginPin) || !/^\d{4}$/.test(securityPins.transferPin)) {
      toast({ title: "Invalid PIN", description: "The login PIN must contain 6 digits and the transfer PIN must contain 4 digits.", variant: "destructive" });
      return;
    }
    if (securityPins.loginPin !== securityPins.confirmLoginPin || securityPins.transferPin !== securityPins.confirmTransferPin) {
      toast({ title: "PINs do not match", description: "Check each PIN and its confirmation.", variant: "destructive" });
      return;
    }
    if (securityPins.loginPin === securityPins.transferPin) {
      toast({ title: "Choose different PINs", description: "Your login and transfer PINs must be different.", variant: "destructive" });
      return;
    }

    setPinSetupSubmitting(true);
    try {
      const { error } = await supabase.rpc('set_missing_account_pins', {
        p_login_pin: securityPins.loginPin,
        p_transfer_pin: securityPins.transferPin,
      });
      if (error) throw error;

      setSecurityPins({
        loginPin: '',
        confirmLoginPin: '',
        transferPin: '',
        confirmTransferPin: '',
      });
      setPinSetupOpen(false);
      setAccountCreated(true);
    } catch (error) {
      toast({
        title: "Unable to save security PINs",
        description: error?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setPinSetupSubmitting(false);
    }
  };


  const proceedToDashboard = () => {
    const user = supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        toast({ title: "Error", description: "User not authenticated", variant: "destructive" });
        return;
      } 

        // Store user session data locally
      localStorage.setItem('userSession', JSON.stringify({
        id: user.id,                      // 🔥 MOST IMPORTANT
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phone,
        dateOfBirth: formData.dateOfBirth,
        address: "",
        occupation: "",
        accountNumber: generatedAccountNumber,
        checking_account_balance: 0,
        savings_account_balance: 0
      }));
      navigate('/dashboard');
    });

  };

  const handlePinSetupOpenChange = async (open) => {
    if (open) {
      setPinSetupOpen(true);
      return;
    }
    if (pinSetupSubmitting) return;

    const { error } = await supabase.auth.signOut();
    if (error) {
      toast({
        title: "Unable to cancel PIN setup",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setPinSetupOpen(false);
    toast({
      title: "PIN setup required",
      description: "Sign in to finish setting up your security PINs.",
    });
    navigate('/login', { replace: true });
  };

  // const proceedToDashboard = async () => {
  //   const { data: profile, error } = await supabase
  //     .from('accounts')
  //     .select('*')
  //     .eq('id', user.id)
  //     .single();

  //   if (!error && profile) {
  //     localStorage.setItem('userSession', JSON.stringify(profile));
  //   }

  //   navigate('/dashboard');
  // };

  return (
    <div className="alturas-page alturas-auth-page">
      {/* <BankPageHeader page="signup" /> */}
      <main className="alturas-page-content alturas-auth-layout">
          <Card className="alturas-auth-panel">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl text-primary">Create Your Profile</CardTitle>
              <CardDescription>Create a profile on West Bridge Finance and get started with our services.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    name="fullName"
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={handleInputChange}
                    placeholder="Enter your full name"
                  />
                </div>

                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="Enter your email"
                  />
                </div>

                <div>
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="Enter your phone number"
                  />
                </div>

                <div>
                  <Label htmlFor="dateOfBirth">Date of Birth</Label>
                  <Input
                    id="dateOfBirth"
                    name="dateOfBirth"
                    type="date"
                    required
                    value={formData.dateOfBirth}
                    onChange={handleInputChange}
                  />
                </div>

                {/* <div>
                  <Label htmlFor="nationalId">SSN</Label>
                  <Input
                    id="nationalId"
                    name="nationalId"
                    type="text"
                    value={formData.nationalId}
                    onChange={handleInputChange}
                    placeholder="Enter your SSN"
                  />
                </div>

                <div>
                  <Label htmlFor="referralCode">Referral Code (Optional)</Label>
                  <Input
                    id="referralCode"
                    name="referralCode"
                    type="text"
                    value={formData.referralCode}
                    onChange={handleInputChange}
                    placeholder="Enter referral code (e.g., REF-3032123456)"
                  />
                  <p className="text-sm text-muted-foreground mt-1">
                    Have a referral code? Enter it and both you and your referrer get $5,000!
                  </p>
                </div> */}

                <div>
                  <Label htmlFor="password">Create Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={formData.password}
                      onChange={handleInputChange}
                      placeholder="Create a strong password"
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

                <div>
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      placeholder="Confirm your password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="alturas-security-note flex items-center space-x-2 text-sm text-muted-foreground bg-secondary p-3 rounded-lg">
                  <Lock className="w-4 h-4" />
                  <span>Your details are encrypted and secure</span>
                </div>

                <Button type="submit" className="alturas-primary-button w-full" size="lg" id="openAccountButton">
                  Open Account
                </Button>
              </form>

              <div className="mt-6 text-center">
                <p className="text-sm text-muted-foreground">
                  Already have an account?{' '}
                  <Button variant="link" className="p-0" onClick={() => navigate('/login')}>
                    Sign In
                  </Button>
                </p>
              </div>
            </CardContent>
          </Card>
      </main>
      <Dialog open={pinSetupOpen} onOpenChange={handlePinSetupOpenChange}>
        <DialogContent className="alturas-auth-dialog max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl overflow-y-auto rounded-2xl p-4 shadow-2xl sm:w-[calc(100%-2rem)] sm:p-7">
          <DialogHeader className="space-y-2">
            <p className="security-pin-step-label">Step 2 of 2 · Secure your account</p>
            <DialogTitle className="text-xl font-bold sm:text-2xl">Create your security PINs</DialogTitle>
            <DialogDescription>
              Set up separate PINs before we confirm your new account.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSecurityPins} className="mt-4 space-y-5">
            <div className="security-pin-setup-grid">
              <section className="security-pin-card">
                <div className="security-pin-card-heading">
                  <span className="security-pin-card-number">01</span>
                  <div>
                    <h3>Login PIN</h3>
                    <p>6 digits · Used after your password</p>
                  </div>
                </div>
              <SecurityPinField
                id="loginPin"
                label="Create login PIN"
                value={securityPins.loginPin}
                onChange={(value) => setSecurityPins(previous => ({ ...previous, loginPin: value }))}
              />
              <SecurityPinField
                id="confirmLoginPin"
                label="Confirm login PIN"
                value={securityPins.confirmLoginPin}
                onChange={(value) => setSecurityPins(previous => ({ ...previous, confirmLoginPin: value }))}
              />
              </section>
              <section className="security-pin-card">
                <div className="security-pin-card-heading">
                  <span className="security-pin-card-number">02</span>
                  <div>
                    <h3>Transfer PIN</h3>
                    <p>4 digits · Authorizes transfers and withdrawals</p>
                  </div>
                </div>
              <SecurityPinField
                id="transferPin"
                label="Create transfer PIN"
                length={4}
                value={securityPins.transferPin}
                onChange={(value) => setSecurityPins(previous => ({ ...previous, transferPin: value }))}
              />
              <SecurityPinField
                id="confirmTransferPin"
                label="Confirm transfer PIN"
                length={4}
                value={securityPins.confirmTransferPin}
                onChange={(value) => setSecurityPins(previous => ({ ...previous, confirmTransferPin: value }))}
              />
              </section>
            </div>
            <p className="security-pin-dialog-note"><Lock size={16} aria-hidden="true" /> Both PINs are securely hashed and never saved in browser storage.</p>
            <Button type="submit" className="alturas-primary-button w-full" disabled={pinSetupSubmitting}>
              {pinSetupSubmitting ? 'Saving PINs...' : 'Save PINs & Continue'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={accountCreated}>
        <DialogContent className="alturas-auth-dialog w-[calc(100%-2rem)] max-w-md rounded-2xl border-0 p-0 shadow-2xl">
          <div className="px-5 pb-6 pt-8 text-center sm:px-8 sm:pb-8">
            <DialogHeader className="items-center space-y-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/60">
                <CheckCircle aria-hidden="true" className="h-9 w-9 text-emerald-600" />
              </div>
              <DialogTitle className="text-xl font-bold text-slate-900 sm:text-2xl">
                Account created Successfully
              </DialogTitle>
              <DialogDescription className="max-w-sm text-sm leading-relaxed text-slate-500">
                Your account has been created successfully. Your account number is ready below.
              </DialogDescription>
            </DialogHeader>
            <div className="my-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-4">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Account Number
              </p>
              <p className="break-all text-2xl font-bold tracking-wide text-slate-900">
                {generatedAccountNumber}
              </p>
            </div>
            <Button onClick={proceedToDashboard} className="alturas-primary-button w-full" size="lg">
              Proceed to Dashboard
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OpenAccount;