import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import supabase from '@/lib/supabaseClient';

const ForgotPassword = () => {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) throw error;
      setEmailSent(true);
    } catch (error) {
      console.error('Password reset email request failed:', error);
      toast({
        title: 'Unable to send reset email',
        description: error?.message || 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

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
              {emailSent ? <CheckCircle2 size={26} /> : <KeyRound size={25} />}
            </div>
            <CardTitle className="text-2xl text-primary">
              {emailSent ? 'Check your inbox' : 'Forgot your password?'}
            </CardTitle>
            <CardDescription>
              {emailSent
                ? 'If an account exists for that email, we sent a secure password reset link.'
                : 'Enter the email address associated with your account and we’ll send you a secure reset link.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {emailSent ? (
              <div className="space-y-5">
                <div className="auth-page-security-note" role="status">
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>For your security, the message does not confirm whether an account exists.</span>
                </div>
                <Link to="/login" className="auth-page-back-button">
                  <ArrowLeft size={17} aria-hidden="true" /> Back to sign in
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="auth-page-field">
                  <Label htmlFor="reset-email">Email address</Label>
                  <Input
                    id="reset-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div className="auth-page-security-note">
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>Reset links expire for your protection. Never share them with anyone.</span>
                </div>
                <Button type="submit" className="alturas-primary-button w-full" disabled={isSubmitting}>
                  {isSubmitting ? 'Sending reset link…' : 'Send reset link'}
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

export default ForgotPassword;
