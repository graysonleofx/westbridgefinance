import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowRight, Check, Eye, EyeOff, Landmark, LoaderCircle, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import supabase from '@/lib/supabaseClient';
import '@/components/BankPages.css';
import './AdminLogin.css';

const AdminLogin = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.email || !formData.password) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password
      });

      if (error || !data.user) {
        toast({
          title: "Authentication Failed",
          description: error?.message || "Invalid credentials",
          variant: "destructive"
        });
        return;
      }

      const { data: account, error: roleError } = await supabase
        .from('accounts')
        .select('role')
        .eq('id', data.user.id)
        .single();
      if (roleError || account?.role !== 'admin') {
        await supabase.auth.signOut();
        toast({ title: "Access denied", description: "This account is not an administrator.", variant: "destructive" });
        return;
      }

      localStorage.setItem('admin', JSON.stringify({
        isAdmin: true,
        email: formData.email,
        supabaseUser: data.user
      }));

      toast({
        title: "Login Successful",
        description: "Welcome to the Admin Dashboard!",
      });

      navigate('/admin/dashboard');
    } catch (error) {
      console.error('Admin authentication failed:', error);
      toast({
        title: "Sign-in unavailable",
        description: error?.message || "Please try again in a moment.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="alturas-page alturas-auth-page admin-login-page">
      <main className="admin-login-layout">
        <Link to="/" className="auth-page-brand admin-login-brand" aria-label="West Bridge Finance home">
          <span className="auth-page-brand-mark"><Landmark size={19} aria-hidden="true" /></span>
          <span>West Bridge <strong>Finance</strong></span>
        </Link>

        <div className="admin-login-grid">
          <section className="admin-login-intro">
            <p className="admin-login-eyebrow"><span /> ADMINISTRATOR ACCESS</p>
            <h1>Secure oversight.<br /><em>Clear operations.</em></h1>
            <p className="admin-login-intro-copy">
              Sign in to manage account activity and administration tools from one focused workspace.
            </p>
            <div className="admin-login-feature-list">
              <div>
                <span className="admin-login-feature-icon"><ShieldCheck aria-hidden="true" /></span>
                <span><strong>Role-verified access</strong><small>Administrator permissions are checked at sign-in.</small></span>
              </div>
              <div>
                <span className="admin-login-feature-icon"><LockKeyhole aria-hidden="true" /></span>
                <span><strong>Secure authentication</strong><small>Sign in with your authorized account credentials.</small></span>
              </div>
              <div>
                <span className="admin-login-feature-icon"><Check aria-hidden="true" /></span>
                <span><strong>Focused workspace</strong><small>Find key account and transaction tools quickly.</small></span>
              </div>
            </div>
          </section>

          <Card className="alturas-auth-panel admin-login-card">
            <CardHeader className="admin-login-card-header">
              <span className="auth-page-icon"><ShieldCheck aria-hidden="true" /></span>
              <p className="admin-login-card-kicker">WEST BRIDGE FINANCE</p>
              <CardTitle>Administrator sign in</CardTitle>
              <CardDescription>Use your authorized administrator account to continue.</CardDescription>
            </CardHeader>

            <CardContent className="admin-login-card-content">
              <form onSubmit={handleSubmit} className="admin-login-form" aria-busy={isLoading}>
                <div className="auth-page-field">
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="name@company.com"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    disabled={isLoading}
                  />
                </div>

                <div className="auth-page-field">
                  <Label htmlFor="password">Password</Label>
                  <div className="admin-login-password">
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={formData.password}
                      onChange={handleInputChange}
                      required
                      disabled={isLoading}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="admin-login-password-toggle"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      disabled={isLoading}
                    >
                      {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </Button>
                  </div>
                </div>

                <div className="auth-page-security-note admin-login-security-note">
                  <ShieldCheck aria-hidden="true" />
                  <span>Your account role is verified before access to the admin workspace is granted.</span>
                </div>

                <Button
                  type="submit"
                  variant="hero"
                  className="alturas-primary-button admin-login-submit"
                  size="lg"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <><LoaderCircle className="admin-login-spinner" aria-hidden="true" /> Verifying access…</>
                  ) : (
                    <>Continue to dashboard <ArrowRight aria-hidden="true" /></>
                  )}
                </Button>
              </form>
              <Link to="/" className="admin-login-return">Return to West Bridge Finance</Link>
            </CardContent>
          </Card>
        </div>

        <footer className="admin-login-footer">
          <span>West Bridge Finance</span>
          <span className="admin-login-footer-dot" aria-hidden="true">·</span>
          <span>Administrator sign-in</span>
        </footer>
      </main>
    </div>
  );
};

export default AdminLogin;

