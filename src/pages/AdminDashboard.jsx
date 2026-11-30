import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import AdminSidebar from '@/components/AdminSidebar';
import { 
  Users, 
  UserCheck, 
  UserX, 
  TrendingUp,
  TrendingDown,
  Activity,
  AlertCircle,
  Menu,
  LogOut,
  ArrowRight,
  CircleDollarSign,
  Clock3,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import BrandLogo from '@/components/BrandLogo';
import supabase from '@/lib/supabaseClient'; 
import './AdminDashboard.css';

const AdminDashboard = () => {
  const navigate = useNavigate();

  // Check admin login on mount
  useEffect(() => {
    const adminData = localStorage.getItem('admin');
    if (!adminData) {
      navigate('/admin/login');
      return;
    }
    const parsed = JSON.parse(adminData);
    if (!parsed.isAdmin) {
      navigate('/admin/dashboard');
      return;
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('admin');
    localStorage.removeItem('adminSession');
    navigate('/admin/login');
  };

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    blockedUsers: 0,
    totalBalance: 0,
    todayTransactions: 0,
    pendingTransactions: 0
  });
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    const fetchStats = async () => {
      setDashboardLoading(true);
      setDashboardError('');
      try {
        const now = new Date();
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date(now);
        end.setHours(23, 59, 59, 999);

        const [
          usersResult,
          activeUsersResult,
          blockedUsersResult,
          balancesResult,
          todayTransactionsResult,
          pendingTransactionsResult,
          recentTransactionsResult
        ] = await Promise.all([
          supabase.from('accounts').select('id', { count: 'exact', head: true }),
          supabase.from('accounts').select('id', { count: 'exact', head: true }).eq('status', 'active'),
          supabase.from('accounts').select('id', { count: 'exact', head: true }).eq('status', 'blocked'),
          supabase.from('accounts').select('checking_account_balance, savings_account_balance'),
          supabase.from('transactions').select('id', { count: 'exact', head: true })
            .gte('created_at', start.toISOString()).lte('created_at', end.toISOString()),
          supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
          supabase.from('transactions')
            .select('id, account_name, amount, type, status, created_at')
            .order('created_at', { ascending: false })
            .limit(6)
        ]);

        const queryError = [
          usersResult,
          activeUsersResult,
          blockedUsersResult,
          balancesResult,
          todayTransactionsResult,
          pendingTransactionsResult,
          recentTransactionsResult
        ].find((result) => result.error)?.error;
        if (queryError) throw queryError;

        const totalBalance = (balancesResult.data || []).reduce(
          (sum, row) => sum + Number(row.checking_account_balance || 0) + Number(row.savings_account_balance || 0),
          0
        );

        if (!mounted) return;

        setStats({
          totalUsers: usersResult.count || 0,
          activeUsers: activeUsersResult.count || 0,
          blockedUsers: blockedUsersResult.count || 0,
          totalBalance,
          todayTransactions: todayTransactionsResult.count || 0,
          pendingTransactions: pendingTransactionsResult.count || 0,
        });
        setRecentTransactions(recentTransactionsResult.data || []);
      } catch (err) {
        console.error("STAT ERROR:", err);
        if (mounted) setDashboardError('Dashboard data could not be loaded. Refresh to try again.');
      } finally {
        if (mounted) setDashboardLoading(false);
      }
    };

    fetchStats();
    return () => { mounted = false; };
  }, [refreshKey]);

  const formatCurrency = (amount) => new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0
  }).format(Number.isFinite(Number(amount)) ? Number(amount) : 0);

  const formatDate = (date) => {
    if (!date) return '—';
    const parsedDate = new Date(date);
    return Number.isNaN(parsedDate.getTime())
      ? '—'
      : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(parsedDate);
  };

  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case 'completed': return 'default';
      case 'pending': return 'secondary';
      case 'failed': return 'destructive';
      default: return 'secondary';
    }
  };

  const getTransactionIcon = (type) => {
    switch (type) {
      case 'deposit': return <TrendingUp className="w-4 h-4" />;
      case 'withdrawal': return <TrendingDown className="w-4 h-4" />;
      case 'transfer': return <Activity className="w-4 h-4" />;
      default: return <Activity className="w-4 h-4" />;
    }
  };

  const metricCards = [
    { title: 'Total users', value: stats.totalUsers.toLocaleString(), detail: 'Registered account profiles', icon: Users, tone: 'users' },
    {
      title: 'Active users',
      value: stats.activeUsers.toLocaleString(),
      detail: stats.totalUsers ? `${((stats.activeUsers / stats.totalUsers) * 100).toFixed(1)}% of all users` : 'No user records yet',
      icon: UserCheck,
      tone: 'active'
    },
    { title: 'Blocked users', value: stats.blockedUsers.toLocaleString(), detail: 'Accounts currently restricted', icon: UserX, tone: 'blocked' },
    { title: 'Total balances', value: formatCurrency(stats.totalBalance), detail: 'Combined account balances · USD', icon: CircleDollarSign, tone: 'balance' },
  ];

  return (
    <div className="admin-dashboard">
      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="admin-dashboard-main">
        <header className="admin-dashboard-topbar">
          <div className="admin-dashboard-topbar-title">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="admin-dashboard-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin navigation"
            >
              <Menu aria-hidden="true" />
            </Button>
            <span className="admin-topbar-brand"><BrandLogo variant="mark" />West Bridge <strong>Finance</strong></span>
            <span className="admin-topbar-divider" aria-hidden="true">/</span>
            <span className="admin-topbar-current">Overview</span>
          </div>
          <div className="admin-dashboard-topbar-actions">
            <span className="admin-access-indicator"><ShieldCheck aria-hidden="true" /> Admin workspace</span>
            <Button
              type="button"
              variant="outline"
              className="admin-refresh-button"
              onClick={() => setRefreshKey((current) => current + 1)}
              disabled={dashboardLoading}
            >
              <RefreshCw className={dashboardLoading ? 'animate-spin' : ''} aria-hidden="true" />
              <span>Refresh</span>
            </Button>
            <Button type="button" className="admin-dashboard-logout" onClick={handleLogout}>
              <LogOut aria-hidden="true" />
              <span>Log out</span>
            </Button>
          </div>
        </header>

        <div className="admin-dashboard-content">
          <section className="admin-dashboard-intro">
            <div>
              <p className="admin-dashboard-eyebrow">OPERATIONS OVERVIEW</p>
              <h1>Platform overview</h1>
              <p className="admin-dashboard-subtitle">A clear view of accounts, balances, and recent activity.</p>
            </div>
            <div className="admin-dashboard-date">
              <Clock3 aria-hidden="true" />
              <span>{new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).format(new Date())}</span>
            </div>
          </section>

          {dashboardError && (
            <div className="admin-dashboard-error" role="alert">
              <AlertCircle aria-hidden="true" />
              <span>{dashboardError}</span>
            </div>
          )}

          <section className="admin-metric-grid" aria-label="Platform metrics">
            {metricCards.map((metric) => {
              const MetricIcon = metric.icon;
              return (
                <Card className={`admin-metric-card tone-${metric.tone}`} key={metric.title}>
                  <CardHeader className="admin-metric-header">
                    <CardTitle>{metric.title}</CardTitle>
                    <span className="admin-metric-icon"><MetricIcon aria-hidden="true" /></span>
                  </CardHeader>
                  <CardContent>
                    <p className={`admin-metric-value${dashboardLoading ? ' is-loading' : ''}`}>
                      {dashboardLoading ? '—' : dashboardError ? 'Unavailable' : metric.value}
                    </p>
                    <p className="admin-metric-detail">{dashboardError ? 'Refresh to retry loading this metric' : metric.detail}</p>
                  </CardContent>
                </Card>
              );
            })}
          </section>

          <section className="admin-dashboard-panels">
            <Card className="admin-dashboard-panel admin-transactions-panel">
              <CardHeader className="admin-panel-header">
                <div>
                  <CardTitle>Recent transactions</CardTitle>
                  <CardDescription>Latest recorded activity across accounts</CardDescription>
                </div>
                <Button type="button" variant="ghost" className="admin-view-all" onClick={() => navigate('/admin/transactions')}>
                  View all <ArrowRight aria-hidden="true" />
                </Button>
              </CardHeader>
              <CardContent className="admin-transactions-content">
                {dashboardLoading ? (
                  <div className="admin-loading-state" role="status">
                    <span className="admin-loading-dot" />
                    <span>Loading recent activity…</span>
                  </div>
                ) : dashboardError ? (
                  <div className="admin-empty-state">
                    <AlertCircle aria-hidden="true" />
                    <p>Transactions are unavailable right now.</p>
                  </div>
                ) : recentTransactions.length === 0 ? (
                  <div className="admin-empty-state">
                    <Activity aria-hidden="true" />
                    <p>No transaction activity has been recorded yet.</p>
                  </div>
                ) : (
                  <div className="admin-transaction-list">
                    {recentTransactions.map((transaction) => (
                      <div key={transaction.id} className="admin-transaction-row">
                        <span className={`admin-transaction-icon type-${String(transaction.type || 'other').toLowerCase()}`}>
                          {getTransactionIcon(transaction.type)}
                        </span>
                        <div className="admin-transaction-main">
                          <p className="admin-transaction-name">{transaction.account_name || 'Account activity'}</p>
                          <p className="admin-transaction-meta">
                            <span>{String(transaction.type || 'unknown').replace(/_/g, ' ')}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDate(transaction.created_at)}</span>
                          </p>
                        </div>
                        <div className="admin-transaction-summary">
                          <strong>{formatCurrency(transaction.amount)}</strong>
                          <Badge variant={getStatusBadgeVariant(transaction.status)} className={`admin-transaction-status status-${String(transaction.status || 'unknown').toLowerCase()}`}>
                            {transaction.status || 'Unknown'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="admin-dashboard-side-panels">
              <Card className="admin-dashboard-panel admin-activity-panel">
                <CardHeader className="admin-panel-header">
                  <div>
                    <CardTitle>Today’s activity</CardTitle>
                    <CardDescription>Transactions recorded today</CardDescription>
                  </div>
                  <span className="admin-panel-icon"><Activity aria-hidden="true" /></span>
                </CardHeader>
                <CardContent>
                  <div className="admin-activity-total">
                    <strong>{dashboardLoading ? '—' : dashboardError ? '—' : stats.todayTransactions.toLocaleString()}</strong>
                    <span>transactions</span>
                  </div>
                  <button type="button" className="admin-pending-link" onClick={() => navigate('/admin/transactions')}>
                    <span className="admin-pending-link-icon"><AlertCircle aria-hidden="true" /></span>
                    <span><strong>Pending transactions</strong><small>Open transaction records</small></span>
                    <Badge variant="secondary">{dashboardLoading || dashboardError ? '—' : stats.pendingTransactions}</Badge>
                  </button>
                </CardContent>
              </Card>

              <Card className="admin-dashboard-panel admin-quick-actions">
                <CardHeader className="admin-panel-header">
                  <div>
                    <CardTitle>Quick actions</CardTitle>
                    <CardDescription>Jump to common tasks</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="admin-quick-action-list">
                  <button type="button" className="admin-quick-action" onClick={() => navigate('/admin/users')}>
                    <Users aria-hidden="true" />
                    <span>Manage users</span>
                    <ArrowRight aria-hidden="true" />
                  </button>
                  <button type="button" className="admin-quick-action" onClick={() => navigate('/admin/transactions')}>
                    <Activity aria-hidden="true" />
                    <span>Review transactions</span>
                    <ArrowRight aria-hidden="true" />
                  </button>
                  <button type="button" className="admin-quick-action" onClick={() => navigate('/admin/pending-deposits')}>
                    <TrendingUp aria-hidden="true" />
                    <span>Review deposits</span>
                    <ArrowRight aria-hidden="true" />
                  </button>
                </CardContent>
              </Card>
            </div>
          </section>
          <footer className="admin-dashboard-footer">West Bridge Finance <span>·</span> Admin workspace</footer>
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard;
