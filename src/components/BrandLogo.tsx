import './BrandLogo.css';

type BrandLogoProps = {
  variant?: 'wordmark' | 'mark';
  className?: string;
  alt?: string;
};

const BrandLogo = ({ variant = 'wordmark', className = '', alt = '' }: BrandLogoProps) => (
  <img
    src={variant === 'wordmark' ? '/westbridge-finance-wordmark.png' : '/westbridge-finance-icon.png'}
    alt={alt}
    aria-hidden={alt ? undefined : true}
    className={`brand-logo-image brand-logo-${variant}${className ? ` ${className}` : ''}`}
  />
);

export default BrandLogo;
