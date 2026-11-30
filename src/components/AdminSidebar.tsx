import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  CreditCard, 
  Settings, 
  LogOut,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import BrandLogo from '@/components/BrandLogo';
import { useToast } from '@/hooks/use-toast';
import './AdminSidebar.css';

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const AdminSidebar = ({ isOpen, onClose }: AdminSidebarProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogout = () => {
    localStorage.removeItem('admin');
    localStorage.removeItem('adminSession');
    toast({
      title: "Logged Out",
      description: "You have been successfully logged out"
    });
    navigate('/admin/login');
  };

  const navItems = [
    {
      title: 'Dashboard',
      href: '/admin/dashboard',
      icon: LayoutDashboard
    },
    {
      title: 'Users',
      href: '/admin/users',
      icon: Users
    },
    {
      title: 'Transactions',
      href: '/admin/transactions',
      icon: CreditCard
    },
    {
      title: 'Pending Deposits',
      href: '/admin/pending-deposits',
      icon: CreditCard
    },
    {
      title: 'Settings',
      href: '/admin/settings',
      icon: Settings
    }
  ];

  return (
    <div className={`admin-sidebar-shell${isOpen ? ' is-open' : ''}`}>
      <button
        type="button"
        className="admin-sidebar-backdrop"
        onClick={onClose}
        aria-label="Close admin navigation"
        tabIndex={isOpen ? 0 : -1}
      />
      <aside className="admin-sidebar-panel" aria-label="Admin navigation">
        <div className="admin-sidebar-brand">
          <div className="admin-sidebar-brand-mark"><BrandLogo variant="mark" /></div>
          <div className="admin-sidebar-brand-copy">
            <strong>West Bridge</strong>
            <span>Finance · Admin</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="admin-sidebar-close"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <nav className="admin-sidebar-nav" aria-label="Admin navigation">
          <p className="admin-sidebar-label">WORKSPACE</p>
          <ul>
            {navItems.map((item) => (
              <li key={item.href}>
                <NavLink
                  to={item.href}
                  onClick={onClose}
                  className={({ isActive }) => `admin-sidebar-link${isActive ? ' is-active' : ''}`}
                >
                  <item.icon aria-hidden="true" />
                  <span>{item.title}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-sidebar-role">
            <span className="admin-sidebar-avatar">A</span>
            <span><strong>Administrator</strong><small>Control panel access</small></span>
          </div>
          <Button type="button" variant="ghost" className="admin-sidebar-logout" onClick={handleLogout}>
            <LogOut aria-hidden="true" />
            <span>Log out</span>
          </Button>
          <p className="admin-sidebar-footer-note">West Bridge Finance</p>
        </div>
      </aside>
    </div>
  );
};

export default AdminSidebar;