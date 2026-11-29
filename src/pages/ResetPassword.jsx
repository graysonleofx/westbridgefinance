import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import supabase from '@/lib/supabaseClient';

const ResetPassword = () => {
  const { toast } = useToast();
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [checkingRecovery, setCheckingRecovery] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && event === 'PASSWORD_RECOVERY' && session) {
        setRecoveryReady(true);
        setCheckingRecovery(false);
      }
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error('Could not validate password recovery session:', error);
      }
      if (data.session) setRecoveryReady(true);
      setCheckingRecovery(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (password.length < 8) {
      toast({ title: 'Password is too short', description: 'Use at least 8 characters.', variant: 'destructive' });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: 'Passwords do not match', description: 'Enter the same password in both fields.', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPasswordUpdated(true);
    } catch (error) {
      console.error('Password update failed:', error);
      toast({
        title: 'Unable to update password',
        description: error?.message || 'Please request a new reset link and try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const title = passwordUpdated
    ? 'Password updated'
    : recoveryReady
      ? 'Create a new password'
      : 'Reset link unavailable';

  return (
    <div className="alturas-page alturas-auth-page auth-recovery-page">
      <main className="alturas-page-content alturas-auth-layout">
        <Link to="/" className="auth-page-brand" aria-label="West Bridge Finance home">
          <span className="auth-page-brand-mark"><KeyRound size={19} aria-hidden="true" /></span>
          <span>West Bridge <strong>Finance</strong></span>
        </Link>
        <Card className="alturas-auth-panel">
          <CardHeader className="text-center">
            <div className="auth-page-icon" aria-hidden="true">
              {passwordUpdated ? <CheckCircle2 size={26} /> : <KeyRound size={25} />}
            </div>
            <CardTitle className="text-2xl text-primary">{checkingRecovery ? 'Verifying reset link' : title}</CardTitle>
            <CardDescription>
              {checkingRecovery
                ? 'Please wait while we validate your secure reset link.'
                : passwordUpdated
                  ? 'Your password has been updated. You can now sign in with your new password.'
                  : recoveryReady
                    ? 'Choose a strong password that you have not used for this account before.'
                    : 'This reset link is invalid or expired. Request a new link to continue.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {checkingRecovery ? (
              <div className="auth-page-security-note" role="status">
                <ShieldCheck size={18} aria-hidden="true" /> Verifying your reset link…
              </div>
            ) : passwordUpdated || !recoveryReady ? (
              <Link to={passwordUpdated ? '/login' : '/forgot-password'} className="alturas-primary-button auth-page-button">
                {passwordUpdated ? 'Continue to sign in' : 'Request a new link'}
              </Link>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="auth-page-field">
                  <Label htmlFor="new-password">New password</Label>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                  />
                </div>
                <div className="auth-page-field">
                  <Label htmlFor="confirm-new-password">Confirm new password</Label>
                  <Input
                    id="confirm-new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Enter your new password again"
                  />
                </div>
                <div className="auth-page-security-note">
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>Your new password is sent directly to the authentication service.</span>
                </div>
                <Button type="submit" className="alturas-primary-button w-full" disabled={isSubmitting}>
                  {isSubmitting ? 'Updating password…' : 'Update password'}
                </Button>
                <Link to="/login" className="auth-page-back-button">
                  <ArrowLeft size={16} aria-hidden="true" /> Back to sign in
                </Link>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default ResetPassword;
