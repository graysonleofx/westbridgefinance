import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AdminSidebar from '@/components/AdminSidebar';
import { useToast } from '@/hooks/use-toast';
import { 
  Users, 
  Plus, 
  Edit, 
  Trash2, 
  Search,
  Menu,
  Eye,
  EyeOff,
  LoaderCircle
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import supabase from '@/lib/supabaseClient';
import '@/components/AdminWorkspace.css';


const AdminUsers = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { toast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState(null);
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    password: '',
    confirm_password: '',
    checking_account_balance: '',
    savings_account_balance: ''
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('accounts')
      .select('*')
      .order('created_at', { ascending: false });

    setLoading(false);

    if (error) {
      toast({
        title: 'Failed to load users',
        description: error.message,
      });
      return;
    }

    // Map DB rows to local shape expected by UI
    const mapped = (data || []).map((u) => ({
      id: u.id?.toString(),
      full_name: u.full_name || '',
      email: u.email || '',
      accountNumber: u.account_number || '',
      checking_account_balance: Number(u.checking_account_balance) || 0,
      savings_account_balance: Number(u.savings_account_balance) || 0,
      status: u.status || 'active',
      createdAt: u.created_at ? new Date(u.created_at).toISOString().split('T')[0] : ''
    }));

    setUsers(mapped);
  };

  // const fetchUsers = async () => {
  //   setLoading(true);
  //   const { data, error } = await supabase
  //     .from('accounts')
  //     .select('*')
  //     .order('created_at', { ascending: false });
  //   setLoading(false);

  //   if (error) {
  //     toast({ title: 'Failed to load users', description: error.message });
  //     return;
  //   }

  //   setUsers(data.map(u => ({
  //     id: u.id,
  //     full_name: u.full_name,
  //     email: u.email,
  //     accountNumber: u.account_number,
  //     checking_account_balance: Number(u.checking_account_balance) || 0,
  //     savings_account_balance: Number(u.savings_account_balance) || 0,
  //     status: u.status || 'active',
  //     createdAt: u.created_at
  //   })));
  // };


  const filteredUsers = users.filter(user =>
    user.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.accountNumber.includes(searchTerm)
  );

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const handleStatusUpdate = async (userId, newStatus) => {
    const user = users.find(account => account.id === userId);
    if (!user || user.status === newStatus || updatingUserId) return;

    setUpdatingUserId(userId);
    try {
      const { data, error } = await supabase
        .from('accounts')
        .update({ status: newStatus })
        .eq('id', userId)
        .select('id')
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error('The account was not updated. Check your admin access and try again.');

      setUsers(prev => prev.map(account => account.id === userId
        ? { ...account, status: newStatus }
        : account));
      toast({
        title: 'Account status updated',
        description: `${user.full_name || user.email} is now ${newStatus}.`
      });
    } catch (error) {
      toast({
        title: 'Unable to update status',
        description: error.message || 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleDeleteUser = async (userId) => {
    const user = users.find(account => account.id === userId);
    if (!user || !window.confirm(`Permanently delete ${user.full_name}? This is allowed only when the account has no balance or financial history.`)) return;

    const { error } = await supabase.rpc('admin_delete_account', {
      p_account_id: userId
    });

    if (error) {
      toast({
        title: 'Delete Failed',
        description: error.message,
        variant: 'destructive'
      });
      return;
    }

    setUsers(prev => prev.filter(user => user.id !== userId));
    toast({
      title: 'User Deleted',
      description: 'The account and sign-in were permanently removed.'
    });
  };

  const handleEditUser = (user) => {
    setSelectedUser(user);
    setFormData({
      full_name: user.full_name,
      email: user.email,
      checking_account_balance: user.checking_account_balance.toString(),
      savings_account_balance: user.savings_account_balance.toString()
    });
    setIsEditDialogOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedUser) return;

    const fullName = formData.full_name.trim();
    const checkingBalance = Number(formData.checking_account_balance);
    const savingsBalance = Number(formData.savings_account_balance);

    if (!fullName || !Number.isFinite(checkingBalance) || checkingBalance < 0 || !Number.isFinite(savingsBalance) || savingsBalance < 0) {
      toast({
        title: 'Invalid user information',
        description: 'Enter a name and non-negative checking and savings balances.',
        variant: 'destructive'
      });
      return;
    }

    const { error } = await supabase.rpc('admin_update_account', {
      p_account_id: selectedUser.id,
      p_full_name: fullName,
      p_checking_balance: checkingBalance,
      p_savings_balance: savingsBalance
    });

    if (error) {
      toast({
        title: 'Update Failed',
        description: error.message,
        variant: 'destructive'
      });
      return;
    }

    setUsers(prev => prev.map(user => user.id === selectedUser.id
      ? {
          ...user,
          full_name: fullName,
          checking_account_balance: checkingBalance,
          savings_account_balance: savingsBalance
        }
      : user));
    setIsEditDialogOpen(false);
    setSelectedUser(null);

    toast({
      title: 'User Updated',
      description: `${fullName} has been updated successfully`
    });
  };

  const generateAccountNumber = () => {
    return '3032' + Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
  };


  // const handleAddUser = async () => {
  //   if (!formData.full_name || !formData.email) {
  //     toast({
  //       title: 'Validation Error',
  //       description: 'Full name and email are required'
  //     });
  //     return;
  //   }

  //   const nextAccountNumber = generateAccountNumber();
  //   setGeneratedAccountNumber(nextAccountNumber);

  //   const password = formData.password || Math.random().toString(36).slice(-8);

  //   try {
  //     // Create auth user (admin)
  //     const { data, error } = await supabase.auth.signUp({
  //       email: formData.email,
  //       password: formData.password,
  //     });

  //     if (error) throw error;
  //     const userId = data?.user?.id;
  //     if (!userId) throw new Error('No user id returned from auth');

  //     // Insert account row in DB
  //     const checking = parseFloat(formData.checking_account_balance) || 0;
  //     const savings = parseFloat(formData.savings_account_balance) || 0;
  //     const insertPayload = {
  //       id: userId,
  //       full_name: formData.full_name,
  //       email: formData.email,
  //       account_number: nextAccountNumber,
  //       checking_account_balance: checking,
  //       savings_account_balance: savings,
  //       balance: checking + savings,
  //       status: 'active'
  //     };

  //     const { error: dbError } = await supabase.from('accounts').insert([insertPayload]);
  //     if (dbError) {
  //       // cleanup created auth user if DB insert failed
  //       if (supabase.auth?.admin?.deleteUser) {
  //         try { await supabase.auth.admin.deleteUser(userId); } catch (e) { /* ignore cleanup failure */ }
  //       }
  //       throw dbError;
  //     }

  //     // Keep UI shape consistent with fetchUsers mapping
  //     const newUser = {
  //       id: userId.toString(),
  //       full_name: formData.full_name,
  //       email: formData.email,
  //       accountNumber: nextAccountNumber,
  //       checking_account_balance: checking,
  //       savings_account_balance: savings,
  //       status: 'active',
  //       createdAt: new Date().toISOString().split('T')[0]
  //     };

  //     // setUsers(prev => [newUser, ...prev]);
  //     await fetchUsers();

  //     setIsAddDialogOpen(false);
  //     setFormData({
  //       full_name: '',
  //       email: '',
  //       password: '',
  //       checking_account_balance: '',
  //       savings_account_balance: ''
  //     });

  //     toast({
  //       title: 'User Added',
  //       description: 'New user has been successfully created'
  //     });
  //   } catch (err) {
  //     const msg = err?.message || String(err);
  //     // Generic toast for failure + some common checks
  //     toast({
  //       title: 'Add User Failed',
  //       description: msg
  //     });

  //     if (msg.includes('already registered') || msg.toLowerCase().includes('already exists')) {
  //       toast({ title: 'User Already Exists', description: 'A user with this email already exists.' });
  //     } else if (msg.includes('Password should be at least') || msg.toLowerCase().includes('password')) {
  //       toast({ title: 'Weak Password', description: 'Password should be at least 6 characters long.' });
  //     } else if (msg.toLowerCase().includes('invalid email')) {
  //       toast({ title: 'Invalid Email', description: 'Please enter a valid email address.' });
  //     }
  //   }
  // };

  const handleAddUser = async (event) => {
    event.preventDefault();
    const fullName = formData.full_name.trim();
    const email = formData.email.trim().toLowerCase();
    const phone = formData.phone.trim();

    if (!fullName || !email || !phone || !formData.date_of_birth || !formData.password) {
      toast({
        title: 'Validation Error',
        description: 'Name, email, phone, date of birth, and password are required.',
        variant: 'destructive'
      });
      return;
    }

    if (formData.password.length < 8) {
      toast({ title: 'Weak Password', description: 'Password must be at least 8 characters long.', variant: 'destructive' });
      return;
    }

    if (formData.password !== formData.confirm_password) {
      toast({ title: 'Passwords do not match', description: 'Enter the same password in both password fields.', variant: 'destructive' });
      return;
    }

    const checking = Number(formData.checking_account_balance === '' ? 0 : formData.checking_account_balance);
    const savings = Number(formData.savings_account_balance === '' ? 0 : formData.savings_account_balance);
    if (!Number.isFinite(checking) || checking < 0 || !Number.isFinite(savings) || savings < 0) {
      toast({ title: 'Invalid Balance', description: 'Balances must be valid non-negative amounts.', variant: 'destructive' });
      return;
    }

    setIsAddingUser(true);
    try {
      const { error } = await supabase.functions.invoke('admin-create-user', {
        body: {
          full_name: fullName,
          email,
          phone,
          date_of_birth: formData.date_of_birth,
          password: formData.password,
          checking_account_balance: checking,
          savings_account_balance: savings,
          account_number: generateAccountNumber(),
        },
      });
      if (error) throw error;

      await fetchUsers();

      setIsAddDialogOpen(false);
      setFormData({
        full_name: '',
        email: '',
        phone: '',
        date_of_birth: '',
        password: '',
        confirm_password: '',
        checking_account_balance: '',
        savings_account_balance: ''
      });
      setShowAddPassword(false);
      setShowConfirmPassword(false);

      toast({
        title: 'User Added',
        description: 'The account is ready. The user will set up their security PINs when they first sign in.'
      });

    } catch (err) {
      let msg = err?.message || 'An unexpected error occurred while creating the account.';
      if (err?.context instanceof Response) {
        const responseText = await err.context.text();
        try {
          const responseBody = JSON.parse(responseText);
          msg = responseBody?.error || msg;
        } catch {
          if (responseText) msg = responseText;
        }
      }

      if (err?.name === 'FunctionsFetchError') {
        msg = 'Could not reach the Supabase user-creation function. Confirm the app is connected to the correct Supabase project and deploy the admin-create-user function.';
      }

      toast({ title: 'Add User Failed', description: msg, variant: 'destructive' });
    } finally {
      setIsAddingUser(false);
    }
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
          <h1 className="text-lg font-semibold">User Management</h1>
          <div className="w-10"></div>
        </div>
        
        <div className="admin-workspace-content">
        {/* Header */}
        <div className="admin-workspace-page-heading flex flex-col sm:flex-row sm:items-center justify-between mb-6 md:mb-8 gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground flex items-center">
              <Users className="w-6 h-6 md:w-8 md:h-8 mr-2 md:mr-3" />
              User Management
            </h1>
            <p className="text-sm md:text-base text-muted-foreground">Manage user accounts and permissions</p>
          </div>
          
          <Dialog
            open={isAddDialogOpen}
            onOpenChange={(open) => {
              if (isAddingUser) return;
              setIsAddDialogOpen(open);
              setFormData({
                full_name: '',
                email: '',
                phone: '',
                date_of_birth: '',
                password: '',
                confirm_password: '',
                checking_account_balance: '',
                savings_account_balance: ''
              });
              setShowAddPassword(false);
              setShowConfirmPassword(false);
            }}
          >
            <DialogTrigger asChild>
              <Button className="flex items-center w-xlg sm:w-auto">
                <Plus className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Add User</span>
                <span className="sm:hidden">Add</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="admin-workspace-dialog sm:max-w-xl">
              <DialogHeader>
                <DialogTitle>Add New User</DialogTitle>
                <DialogDescription>Create a user account with the same profile details required for Open Account.</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddUser} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label htmlFor="add-name">Full Name</Label>
                    <Input
                      id="add-name"
                      autoComplete="name"
                      required
                      value={formData.full_name}
                      onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                      placeholder="Enter full name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="add-email">Email</Label>
                    <Input
                      id="add-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="Enter email address"
                    />
                  </div>
                  <div>
                    <Label htmlFor="add-phone">Phone Number</Label>
                    <Input
                      id="add-phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="Enter phone number"
                    />
                  </div>
                  <div>
                    <Label htmlFor="add-date-of-birth">Date of Birth</Label>
                    <Input
                      id="add-date-of-birth"
                      type="date"
                      autoComplete="bday"
                      max={new Date().toISOString().slice(0, 10)}
                      required
                      value={formData.date_of_birth}
                      onChange={(e) => setFormData(prev => ({ ...prev, date_of_birth: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="add-password">Password</Label>
                    <div className="relative">
                      <Input
                        id="add-password"
                        type={showAddPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={formData.password}
                        onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                        placeholder="At least 8 characters"
                        className="pr-11"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2"
                        aria-label={showAddPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowAddPassword((visible) => !visible)}
                      >
                        {showAddPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="add-confirm-password">Confirm Password</Label>
                    <div className="relative">
                      <Input
                        id="add-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={formData.confirm_password}
                        onChange={(e) => setFormData(prev => ({ ...prev, confirm_password: e.target.value }))}
                        placeholder="Confirm password"
                        className="pr-11"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2"
                        aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                        onClick={() => setShowConfirmPassword((visible) => !visible)}
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="add-checking">Checking Balance <span className="font-normal text-muted-foreground">(optional)</span></Label>
                    <Input
                      id="add-checking"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.checking_account_balance}
                      onChange={(e) => setFormData(prev => ({ ...prev, checking_account_balance: e.target.value }))}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <Label htmlFor="add-savings">Savings Balance <span className="font-normal text-muted-foreground">(optional)</span></Label>
                    <Input
                      id="add-savings"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.savings_account_balance}
                      onChange={(e) => setFormData(prev => ({ ...prev, savings_account_balance: e.target.value }))}
                      placeholder="0"
                    />
                  </div>
                </div>
                <p className="rounded-lg border border-white/10 bg-[#0b2344] px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                  The user will be asked to create their secure login and transfer PINs the first time they sign in.
                </p>
                <DialogFooter>
                  <Button type="button" variant="outline" disabled={isAddingUser} onClick={() => setIsAddDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isAddingUser}>
                    {isAddingUser && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                    {isAddingUser ? 'Creating Account…' : 'Add User'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <Card className="mb-4 md:mb-6">
          <CardContent className="pt-4 md:pt-6">
            <div className="relative flex items-center">
              <Search className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 text-sm md:text-base"
              />
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg md:text-xl">All Users ({filteredUsers.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0 md:p-6">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[120px]">Name</TableHead>
                    <TableHead className="hidden sm:table-cell min-w-[150px]">Email</TableHead>
                    <TableHead className="min-w-[100px]">Account</TableHead>
                    <TableHead className="hidden md:table-cell min-w-[120px]">Balance</TableHead>
                    <TableHead className="min-w-[80px]">Status</TableHead>
                    <TableHead className="min-w-[260px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">
                        <div>
                          <p className="font-medium">{user.full_name}</p>
                          <p className="text-xs text-muted-foreground sm:hidden">{user.email}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">{user.email}</TableCell>
                      <TableCell className="font-mono text-xs md:text-sm">{user.accountNumber}</TableCell>
                      <TableCell className="hidden md:table-cell">{formatCurrency(user?.checking_account_balance + user.savings_account_balance)}</TableCell>
                      <TableCell>
                        <Badge
                          variant={user.status === 'active' ? 'default' : user.status === 'blocked' ? 'destructive' : 'secondary'}
                          className="text-xs capitalize"
                        >
                          {user.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Select
                            value={user.status}
                            onValueChange={(status) => handleStatusUpdate(user.id, status)}
                            disabled={updatingUserId !== null}
                          >
                            <SelectTrigger
                              className="h-8 w-[120px] text-xs"
                              aria-label={`Update ${user.full_name || user.email} account status`}
                            >
                              <SelectValue />
                              {updatingUserId === user.id && <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="blocked">Blocked</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEditUser(user)}
                            className="p-2"
                          >
                            <Edit className="w-3 h-3 md:w-4 md:h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteUser(user.id)}
                            className="p-2"
                          >
                            <Trash2 className="w-3 h-3 md:w-4 md:h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {loading && <div className="p-4 text-sm text-muted-foreground">Loading users...</div>}
            </div>
          </CardContent>
        </Card>

        {/* Edit User Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="admin-workspace-dialog">
            <DialogHeader>
              <DialogTitle>Edit User</DialogTitle>
              <DialogDescription>Update the user's name and account balances.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-name">Full Name</Label>
                <Input
                  id="edit-name"
                  value={formData.full_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={formData.email}
                  readOnly
                />
              </div>
              <div>
                <Label htmlFor="edit-checking">Checking Balance</Label>
                <Input
                  id="edit-checking"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.checking_account_balance}
                  onChange={(e) => setFormData(prev => ({ ...prev, checking_account_balance: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="edit-savings">Savings Balance</Label>
                <Input
                  id="edit-savings"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.savings_account_balance}
                  onChange={(e) => setFormData(prev => ({ ...prev, savings_account_balance: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveEdit}>
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;