import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowLeftRight,
  Banknote,
  CreditCard,
  Headphones,
  Landmark,
  LockKeyhole,
  Menu,
  ShieldCheck,
  Smartphone,
  WalletCards,
  X,
} from 'lucide-react';
import './Index.css';

const services = [
  { icon: WalletCards, title: 'Everyday accounts', text: 'Manage your balance and spending with clear, intuitive account controls.' },
  { icon: ArrowLeftRight, title: 'Instant transfers', text: 'Move money between accounts quickly with a secure confirmation flow.' },
  { icon: CreditCard, title: 'Card management', text: 'Review card details and manage the way you spend in one place.' },
  { icon: ShieldCheck, title: 'Security you control', text: 'Use account protections and identity checks for greater peace of mind.' },
  { icon: Smartphone, title: 'Digital banking', text: 'Access essential banking tools from your phone, tablet, or desktop.' },
  { icon: Headphones, title: 'Responsive support', text: 'Find clear answers and get assistance whenever you need help.' },
];

const faqs = [
  ['How do I open an account?', 'Use Open an Account to create a profile and follow the guided registration steps.'],
  ['Are these real financial services?', 'This portfolio platform demonstrates a banking interface. It does not provide real accounts or financial products.'],
  ['How is my account protected?', 'Use strong passwords, keep your sign-in details private, and complete all identity confirmations requested.'],
];

function Brand() {
  return (
    <Link to="/" className="premium-brand" aria-label="West Bridge Finance home">
      <span className="premium-brand-mark"><Landmark size={19} /></span>
      <span>West Bridge <strong>Finance</strong></span>
    </Link>
  );
}

function BankCard({ variant = 'primary' }: { variant?: 'primary' | 'secondary' }) {
  return (
    <div className={`premium-bank-card premium-bank-card-${variant}`} aria-label="Fictional demonstration card">
      <div className="premium-card-top">
        <span className="premium-card-brand"><Landmark size={16} /> West Bridge</span>
        <span className="premium-card-contactless" aria-label="Contactless">)))</span>
      </div>
      <div className="premium-card-chip" />
      <div className="premium-card-number">•••• &nbsp; •••• &nbsp; •••• &nbsp; 4821</div>
      <div className="premium-card-bottom">
        <div><span>CARD HOLDER</span><strong>JOHN DEO</strong></div>
        <div><span>EXPIRES</span><strong>09/29</strong></div>
      </div>
    </div>
  );
}

const Index = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    setMenuOpen(false);
  };

  return (
    <div className="premium-home">
      <header className={`premium-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="premium-nav">
          <Brand />
          <nav className="premium-desktop-nav" aria-label="Main navigation">
            <button onClick={() => scrollTo('home')}>Home</button>
            <button onClick={() => scrollTo('services')}>Services</button>
            <button onClick={() => scrollTo('cards')}>Cards</button>
            <button onClick={() => scrollTo('about')}>About Us</button>
            <button onClick={() => scrollTo('support')}>Support</button>
          </nav>
          <div className="premium-nav-actions">
            <Link className="premium-login" to="/login">Login</Link>
            <Link className="premium-nav-cta" to="/open-account">Get Started</Link>
            <button className="premium-menu" onClick={() => setMenuOpen(v => !v)} aria-expanded={menuOpen} aria-label="Toggle menu">
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <button
          type="button"
          className={`premium-mobile-backdrop${menuOpen ? ' is-open' : ''}`}
          onClick={() => setMenuOpen(false)}
          aria-label="Close navigation"
          tabIndex={menuOpen ? 0 : -1}
        />
        <nav className={`premium-mobile-nav${menuOpen ? ' is-open' : ''}`} aria-label="Mobile navigation" aria-hidden={!menuOpen}>
          <div className="premium-mobile-nav-head">
            <span>Menu</span>
            <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button>
          </div>
          <button onClick={() => scrollTo('home')} tabIndex={menuOpen ? 0 : -1}><span>01</span>Home<ArrowRight size={17} /></button>
          <button onClick={() => scrollTo('services')} tabIndex={menuOpen ? 0 : -1}><span>02</span>Services<ArrowRight size={17} /></button>
          <button onClick={() => scrollTo('cards')} tabIndex={menuOpen ? 0 : -1}><span>03</span>Cards<ArrowRight size={17} /></button>
          <button onClick={() => scrollTo('about')} tabIndex={menuOpen ? 0 : -1}><span>04</span>About Us<ArrowRight size={17} /></button>
          <button onClick={() => scrollTo('support')} tabIndex={menuOpen ? 0 : -1}><span>05</span>Support<ArrowRight size={17} /></button>
          <div className="premium-mobile-nav-actions">
            <Link to="/login" tabIndex={menuOpen ? 0 : -1}>Login</Link>
            <Link to="/open-account" tabIndex={menuOpen ? 0 : -1}>Get Started <ArrowRight size={17} /></Link>
          </div>
        </nav>
      </header>

      <main>
        <section id="home" className="premium-hero">
          <div className="premium-hero-grid">
            <div className="premium-hero-copy">
              <div className="premium-eyebrow"><span /> Next-generation digital banking</div>
              <h1>Banking built around <em>your life.</em></h1>
              <p>One beautifully simple place to manage accounts, move money, and keep every financial decision clear.</p>
              <div className="premium-hero-actions">
                <Link className="premium-primary-button" to="/open-account">Open an Account <ArrowRight size={18} /></Link>
                <button className="premium-secondary-button" onClick={() => scrollTo('services')}>Explore Services</button>
              </div>
              <div className="premium-trust-row">
                <span><ShieldCheck size={17} /> Secure sign-in</span>
                <span><LockKeyhole size={17} /> Privacy focused</span>
              </div>
            </div>

            <div className="premium-card-stage" aria-label="Premium banking card showcase">
              <div className="premium-orbit premium-orbit-one" />
              <div className="premium-orbit premium-orbit-two" />
              <div className="premium-glow" />
              <BankCard variant="primary" />
              <BankCard variant="secondary" />
              <div className="premium-float-badge"><ShieldCheck size={18} /><span><strong>Protected</strong><small>Privacy controls</small></span></div>
            </div>
          </div>
        </section>

        <section className="premium-stats" aria-label="Platform highlights">
          <div><strong>24/7</strong><span>Digital access</span></div>
          <div><strong>6</strong><span>Core service areas</span></div>
          <div><strong>Secure</strong><span>Account controls</span></div>
          <div><strong>Clear</strong><span>Money visibility</span></div>
        </section>

        <section id="services" className="premium-section">
          <div className="premium-section-heading">
            <div><span className="premium-kicker">Built for everyday life</span><h2>Everything you need.<br />Nothing you don't.</h2></div>
            <p>Modern tools that keep essential banking tasks straightforward, organized, and within reach.</p>
          </div>
          <div className="premium-service-grid">
            {services.map(({ icon: Icon, title, text }) => (
              <article className="premium-service-card" key={title}>
                <div className="premium-service-icon"><Icon size={24} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
                <button onClick={() => scrollTo('support')} aria-label={`Learn about ${title}`}><ArrowRight size={18} /></button>
              </article>
            ))}
          </div>
        </section>

        <section id="cards" className="premium-card-section">
          <div className="premium-card-showcase">
            <div className="premium-showcase-stack"><BankCard variant="secondary" /><BankCard variant="primary" /></div>
          </div>
          <div className="premium-card-copy">
            <span className="premium-kicker">A smarter way to pay</span>
            <h2>Your card, designed for control.</h2>
            <p>Keep card information organized and make account tools easier to understand.</p>
            <ul>
              <li><ShieldCheck size={19} /> Clear security controls</li>
              <li><WalletCards size={19} /> Simple account overview</li>
              <li><Banknote size={19} /> Transparent transactions</li>
            </ul>
            <Link className="premium-primary-button" to="/open-account">Explore Banking <ArrowRight size={18} /></Link>
            <small>Card shown for demonstration only. Details are fictional.</small>
          </div>
        </section>

        <section id="about" className="premium-about">
          <div className="premium-about-copy">
            <span className="premium-kicker">Why choose us</span>
            <h2>Clarity comes standard.</h2>
          </div>
          <div className="premium-about-grid">
            <article><span>01</span><h3>Designed for simplicity</h3><p>Essential actions stay visible and easy to understand.</p></article>
            <article><span>02</span><h3>Built around privacy</h3><p>Thoughtful sign-in and account controls put security first.</p></article>
            <article><span>03</span><h3>Support when needed</h3><p>Helpful resources keep questions clear and answers accessible.</p></article>
          </div>
        </section>

        <section id="support" className="premium-support">
          <div>
            <span className="premium-kicker">Help & support</span>
            <h2>Questions? We're ready to help.</h2>
          </div>
          <Link className="premium-primary-button" to="/contact">Contact Support <ArrowRight size={18} /></Link>
          <div className="premium-faq">
            {faqs.map(([question, answer], index) => (
              <article key={question}>
                <button onClick={() => setOpenFaq(openFaq === index ? -1 : index)} aria-expanded={openFaq === index}>
                  <span>{question}</span><span>{openFaq === index ? '−' : '+'}</span>
                </button>
                {openFaq === index && <p>{answer}</p>}
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="premium-footer">
        <div className="premium-footer-main">
          <div><Brand /><p>A premium digital banking interface concept.</p></div>
          <div><strong>Platform</strong><Link to="/open-account">Open account</Link><Link to="/login">Sign in</Link><button onClick={() => scrollTo('cards')}>Cards</button></div>
          <div><strong>Company</strong><button onClick={() => scrollTo('about')}>About us</button><Link to="/contact">Support</Link></div>
          <div><strong>Security</strong><span>Privacy controls</span><span>Account protection</span></div>
        </div>
        <div className="premium-footer-bottom"><span>© 2026 West Bridge Finance</span><span>Demo platform — no real financial services</span></div>
      </footer>
    </div>
  );
};

export default Index;
