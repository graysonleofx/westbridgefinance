import BrandLogo from '@/components/BrandLogo';
import './LoadingScreen.css';

const LoadingScreen = () => {
  return (
    <div className="brand-loading-screen" role="status" aria-live="polite">
      <div className="brand-loading-content">
        <div className="brand-loading-mark">
          <span className="brand-loading-ring" aria-hidden="true" />
          <BrandLogo variant="mark" className="brand-loading-logo" />
        </div>
        <div className="brand-loading-copy">
          <p className="brand-loading-name">West Bridge <span>Finance</span></p>
          <p className="brand-loading-message">Preparing your secure banking experience</p>
        </div>
        <div className="brand-loading-track" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
};

export default LoadingScreen;