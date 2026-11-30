import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, LockKeyhole, Menu, UserRoundPlus, X } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import './BankPages.css';

type BankPageHeaderProps = {
  page: 'login' | 'signup' | 'contact';
};

const navigation = [
  { label: 'Home', to: '/' },
  { label: 'Services', to: '/#services' },
  { label: 'Cards', to: '/#cards' },
  { label: 'About Us', to: '/#about' },
  { label: 'Support', to: '/#support' },
];

function Brand() {
  return (
    <Link to="/" className="bank-page-brand" aria-label="West Bridge Finance home">
      <BrandLogo variant="wordmark" />
    </Link>
  );
}

const BankPageHeader = ({ page }: BankPageHeaderProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);
  const primaryAction = page === 'login'
    ? { label: 'Open an account', to: '/open-account' }
    : { label: 'Sign in', to: '/login' };

  return (
    <header className="bank-page-header">
      <div className="bank-page-utility">
        <Link to="/" className="bank-page-personal">Personal <ChevronDown size={14} aria-hidden="true" /></Link>
        <Link to="/contact" className="bank-page-contact-link">Contact us</Link>
      </div>
      <div className="bank-page-header-main">
        <Brand />
        <nav className="bank-page-desktop-nav" aria-label="Main navigation">
          {navigation.map((item) => <Link key={item.label} to={item.to}>{item.label}</Link>)}
        </nav>
        <div className="bank-page-header-actions">
          <Link className="bank-page-primary-action is-header-action" to={primaryAction.to}>
            {primaryAction.label === 'Sign in'
              ? <LockKeyhole size={15} aria-hidden="true" />
              : <UserRoundPlus size={16} aria-hidden="true" />}
            <span className="bank-page-action-label-desktop">{primaryAction.label}</span>
            <span className="bank-page-action-label-mobile">{primaryAction.label === 'Sign in' ? 'Sign in' : 'Open account'}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </Link>
          <button type="button" className="bank-page-menu-toggle" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      <button
        type="button"
        className={`bank-page-mobile-backdrop${menuOpen ? ' is-open' : ''}`}
        onClick={() => setMenuOpen(false)}
        aria-label="Close navigation"
        tabIndex={menuOpen ? 0 : -1}
      />
      <nav className={`bank-page-mobile-nav${menuOpen ? ' is-open' : ''}`} aria-label="Mobile navigation" aria-hidden={!menuOpen}>
        <div className="bank-page-mobile-nav-head">
          <span>Navigation</span>
          <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        {navigation.map((item, index) => (
          <Link key={item.label} to={item.to} onClick={() => setMenuOpen(false)} tabIndex={menuOpen ? 0 : -1}>
            <span>{String(index + 1).padStart(2, '0')}</span>{item.label}<ArrowRight size={16} aria-hidden="true" />
          </Link>
        ))}
        <div className="bank-page-mobile-nav-actions">
          <Link to="/login" tabIndex={menuOpen ? 0 : -1}>Login</Link>
          <Link to="/open-account" tabIndex={menuOpen ? 0 : -1}>Get Started <ArrowRight size={16} /></Link>
        </div>
      </nav>
    </header>
  );
};

export default BankPageHeader;