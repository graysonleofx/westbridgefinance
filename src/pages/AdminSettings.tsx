import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import AdminSidebar from '@/components/AdminSidebar';
import { useToast } from '@/hooks/use-toast';
import { 
  Settings, 
  User, 
  Lock, 
  Bell, 
  Shield,
  Save,
  Menu,
  LoaderCircle
} from 'lucide-react';
import '@/components/AdminWorkspace.css';
import supabase from '@/lib/supabaseClient';

const AdminSettings = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  
  const [profileData, setProfileData] = useState({
    name: '',
    email: '',
    role: ''
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [notificationSettings, setNotificationSettings] = useState({
    emailNotifications: true,
    smsNotifications: false,
    transactionAlerts: true,
    systemUpdates: true,
    securityAlerts: true
  });

  const [systemSettings, setSystemSettings] = useState({
    maintenanceMode: false,
    autoBackup: true,
    twoFactorAuth: true,
    sessionTimeout: '30'
  });

  useEffect(() => {
    let active = true;

    const loadAdminProfile = async () => {
      setProfileLoadError('');

      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (!active) return;

      if (authError || !user) {
        navigate('/admin/login', { replace: true });
        return;
      }

      const { data: account, error: accountError } = await supabase
        .from('accounts')
        .select('id, full_name, email, role')
        .eq('id', user.id)
        .single();

      if (!active) return;

      if (accountError || !account) {
        const message = accountError?.message || 'Admin profile could not be found.';
        setProfileLoadError(message);
        toast({
          title: 'Unable to load admin profile',
          description: message,
          variant: 'destructive'
        });
        return;
      }

      if (account.role !== 'admin') {
        await supabase.auth.signOut();
        if (active) navigate('/admin/login', { replace: true });
        return;
      }

      setProfileId(user.id);
      setProfileData({
        name: account.full_name || '',
        email: account.email || user.email || '',
        role: 'System Administrator'
      });
      setProfileLoaded(true);
    };

    loadAdminProfile().catch((error: unknown) => {
      if (!active) return;
      const message = error instanceof Error ? error.message : 'Please try again in a moment.';
      setProfileLoadError(message);
      toast({
        title: 'Unable to load admin profile',
        description: message,
        variant: 'destructive'
      });
    });

    return () => {
      active = false;
    };
  }, [navigate, toast]);

  const handleProfileUpdate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fullName = profileData.name.trim();

    if (!fullName) {
      toast({
        title: 'Name is required',
        description: 'Enter your full name before saving.',
        variant: 'destructive'
      });
      return;
    }

    setIsSavingProfile(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user || user.id !== profileId) {
        throw new Error(authError?.message || 'Your admin session has expired. Please sign in again.');
      }

      const { data: account, error: roleError } = await supabase
        .from('accounts')
        .select('role')
        .eq('id', user.id)
        .single();

      if (roleError || account?.role !== 'admin') {
        throw new Error(roleError?.message || 'Administrator access could not be verified.');
      }

      const { data: updatedAccount, error: updateError } = await supabase
        .from('accounts')
        .update({ full_name: fullName })
        .eq('id', user.id)
        .select('full_name, email, role')
        .single();

      if (updateError || !updatedAccount) {
        throw new Error(updateError?.message || 'The profile could not be saved.');
      }

      setProfileData({
        name: updatedAccount.full_name || '',
        email: updatedAccount.email || user.email || '',
        role: updatedAccount.role === 'admin' ? 'System Administrator' : updatedAccount.role
      });
      toast({
        title: 'Profile updated',
        description: 'Your name has been saved to your administrator account.'
      });
    } catch (error) {
      toast({
        title: 'Unable to update profile',
        description: error instanceof Error ? error.message : 'Please try again in a moment.',
        variant: 'destructive'
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!passwordData.currentPassword) {
      toast({
        title: 'Current password required',
        description: 'Enter your current password to confirm this change.',
        variant: 'destructive'
      });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast({
        title: "Error",
        description: "New passwords do not match.",
        variant: "destructive"
      });
      return;
    }

    if (passwordData.newPassword === passwordData.currentPassword) {
      toast({
        title: 'Choose a new password',
        description: 'Your new password must be different from your current password.',
        variant: 'destructive'
      });
      return;
    }

    if (passwordData.newPassword.length < 8) {
      toast({
        title: "Error", 
        description: "Password must be at least 8 characters long.",
        variant: "destructive"
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user || user.id !== profileId || !user.email) {
        throw new Error(authError?.message || 'Your admin session has expired. Please sign in again.');
      }

      const { data: account, error: roleError } = await supabase
        .from('accounts')
        .select('role')
        .eq('id', user.id)
        .single();

      if (roleError || account?.role !== 'admin') {
        throw new Error(roleError?.message || 'Administrator access could not be verified.');
      }

      const { data: verifiedSession, error: passwordError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: passwordData.currentPassword
      });

      if (passwordError || verifiedSession.user?.id !== user.id) {
        throw new Error(passwordError?.message || 'The current password could not be verified.');
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: passwordData.newPassword
      });

      if (updateError) {
        throw updateError;
      }

      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast({
        title: 'Password changed',
        description: 'Your administrator password has been updated successfully.'
      });
    } catch (error) {
      toast({
        title: 'Unable to change password',
        description: error instanceof Error ? error.message : 'Please try again in a moment.',
        variant: 'destructive'
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleNotificationToggle = (setting: keyof typeof notificationSettings) => {
    setNotificationSettings(prev => ({
      ...prev,
      [setting]: !prev[setting]
    }));
  };

  const handleSystemToggle = (setting: keyof typeof systemSettings) => {
    if (setting === 'sessionTimeout') return;
    
    setSystemSettings(prev => ({
      ...prev,
      [setting]: !prev[setting]
    }));

    toast({
      title: "System Setting Updated",
      description: `${setting.replace(/([A-Z])/g, ' $1').toLowerCase()} has been ${systemSettings[setting] ? 'disabled' : 'enabled'}.`
    });
  };

  return (
    <div className="admin-workspace flex min-h-screen bg-background">
      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <div className="admin-workspace-main flex-1 lg:ml-0">
        {/* Mobile Header */}
        <div className="admin-workspace-mobile-header lg:hidden flex items-center justify-between p-4 border-b border-border bg-card">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </Button>
          <h1 className="text-lg font-semibold">Settings</h1>
          <div className="w-10"></div>
        </div>
        
        <div className="admin-workspace-content">
        {/* Header */}
        <div className="admin-workspace-page-heading mb-6 md:mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground flex items-center">
            <Settings className="w-6 h-6 md:w-8 md:h-8 mr-2 md:mr-3" />
            Admin Settings
          </h1>
          <p className="text-sm md:text-base text-muted-foreground">Manage your admin account and system preferences</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Profile Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <User className="w-5 h-5 mr-2" />
                Profile Information
              </CardTitle>
              <CardDescription>Profile details are loaded from your administrator account.</CardDescription>
            </CardHeader>
            <CardContent>
              {profileLoadError && (
                <p className="mb-4 text-sm text-destructive" role="alert">
                  {profileLoadError}
                </p>
              )}
              <form onSubmit={handleProfileUpdate} className="space-y-4" aria-busy={!profileLoaded || isSavingProfile}>
              <div>
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  value={profileData.name}
                  onChange={(e) => setProfileData(prev => ({ ...prev, name: e.target.value }))}
                  className="text-sm md:text-base"
                  autoComplete="name"
                  placeholder={profileLoaded ? 'Enter your full name' : 'Loading profile…'}
                  disabled={!profileLoaded || isSavingProfile}
                  required
                />
              </div>
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={profileData.email}
                  className="text-sm md:text-base"
                  disabled
                />
                <p className="mt-1 text-xs text-muted-foreground">Sign-in email is managed by secure authentication settings.</p>
              </div>
              <div>
                <Label htmlFor="role">Role</Label>
                <Input
                  id="role"
                  value={profileData.role}
                  disabled
                  className="text-sm md:text-base bg-muted"
                />
              </div>
              <Button type="submit" className="w-full" disabled={!profileLoaded || isSavingProfile}>
                {isSavingProfile ? <LoaderCircle className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                {isSavingProfile ? 'Saving profile…' : 'Update Profile'}
              </Button>
              </form>
            </CardContent>
          </Card>

          {/* Password Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Lock className="w-5 h-5 mr-2" />
                Change Password
              </CardTitle>
              <CardDescription>Confirm your current password before setting a new one.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4" aria-busy={isChangingPassword}>
              <div>
                <Label htmlFor="current-password">Current Password</Label>
                <Input
                  id="current-password"
                  type="password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData(prev => ({ ...prev, currentPassword: e.target.value }))}
                  className="text-sm md:text-base"
                  autoComplete="current-password"
                  disabled={!profileLoaded || isChangingPassword}
                  required
                />
              </div>
              <div>
                <Label htmlFor="new-password">New Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData(prev => ({ ...prev, newPassword: e.target.value }))}
                  className="text-sm md:text-base"
                  autoComplete="new-password"
                  minLength={8}
                  disabled={!profileLoaded || isChangingPassword}
                  required
                />
              </div>
              <div>
                <Label htmlFor="confirm-password">Confirm New Password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                  className="text-sm md:text-base"
                  autoComplete="new-password"
                  minLength={8}
                  disabled={!profileLoaded || isChangingPassword}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={!profileLoaded || isChangingPassword}>
                {isChangingPassword ? <LoaderCircle className="w-4 h-4 mr-2 animate-spin" /> : <Lock className="w-4 h-4 mr-2" />}
                {isChangingPassword ? 'Changing password…' : 'Change Password'}
              </Button>
              </form>
            </CardContent>
          </Card>

          {/* Notification Preferences */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Bell className="w-5 h-5 mr-2" />
                Notification Preferences
              </CardTitle>
              <CardDescription>Configure how you receive system notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="email-notifications" className="text-sm font-medium">Email Notifications</Label>
                  <p className="text-xs text-muted-foreground">Receive notifications via email</p>
                </div>
                <Switch
                  id="email-notifications"
                  checked={notificationSettings.emailNotifications}
                  onCheckedChange={() => handleNotificationToggle('emailNotifications')}
                />
              </div>
              
              <Separator />
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="sms-notifications" className="text-sm font-medium">SMS Notifications</Label>
                  <p className="text-xs text-muted-foreground">Receive notifications via SMS</p>
                </div>
                <Switch
                  id="sms-notifications"
                  checked={notificationSettings.smsNotifications}
                  onCheckedChange={() => handleNotificationToggle('smsNotifications')}
                />
              </div>
              
              <Separator />
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="transaction-alerts" className="text-sm font-medium">Transaction Alerts</Label>
                  <p className="text-xs text-muted-foreground">Get notified about large transactions</p>
                </div>
                <Switch
                  id="transaction-alerts"
                  checked={notificationSettings.transactionAlerts}
                  onCheckedChange={() => handleNotificationToggle('transactionAlerts')}
                />
              </div>
              
              <Separator />
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="system-updates" className="text-sm font-medium">System Updates</Label>
                  <p className="text-xs text-muted-foreground">Receive system maintenance notifications</p>
                </div>
                <Switch
                  id="system-updates"
                  checked={notificationSettings.systemUpdates}
                  onCheckedChange={() => handleNotificationToggle('systemUpdates')}
                />
              </div>
              
              <Separator />
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="security-alerts" className="text-sm font-medium">Security Alerts</Label>
                  <p className="text-xs text-muted-foreground">Important security notifications</p>
                </div>
                <Switch
                  id="security-alerts"
                  checked={notificationSettings.securityAlerts}
                  onCheckedChange={() => handleNotificationToggle('securityAlerts')}
                />
              </div>
            </CardContent>
          </Card>

          {/* System Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Shield className="w-5 h-5 mr-2" />
                System Settings
              </CardTitle>
              <CardDescription>Configure system-wide settings and security</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="maintenance-mode" className="text-sm font-medium">Maintenance Mode</Label>
                  <p className="text-xs text-muted-foreground">Put the system in maintenance mode</p>
                </div>
                <Switch
                  id="maintenance-mode"
                  checked={systemSettings.maintenanceMode}
                  onCheckedChange={() => handleSystemToggle('maintenanceMode')}
                />
              </div>
              
              <Separator />
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="auto-backup" className="text-sm font-medium">Auto Backup</Label>
                  <p className="text-xs text-muted-foreground">Automatically backup system data</p>
                </div>
                <Switch
                  id="auto-backup"
                  checked={systemSettings.autoBackup}
                  onCheckedChange={() => handleSystemToggle('autoBackup')}
                />
              </div>
              
              <Separator />
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="two-factor-auth" className="text-sm font-medium">Two-Factor Authentication</Label>
                  <p className="text-xs text-muted-foreground">Require 2FA for admin access</p>
                </div>
                <Switch
                  id="two-factor-auth"
                  checked={systemSettings.twoFactorAuth}
                  onCheckedChange={() => handleSystemToggle('twoFactorAuth')}
                />
              </div>
              
              <Separator />
              
              <div>
                <Label htmlFor="session-timeout" className="text-sm font-medium">Session Timeout (minutes)</Label>
                <p className="text-xs text-muted-foreground mb-2">Auto-logout after inactivity</p>
                <Input
                  id="session-timeout"
                  type="number"
                  value={systemSettings.sessionTimeout}
                  onChange={(e) => setSystemSettings(prev => ({ ...prev, sessionTimeout: e.target.value }))}
                  className="text-sm md:text-base"
                  min="5"
                  max="120"
                />
              </div>
            </CardContent>
          </Card>
        </div>
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;