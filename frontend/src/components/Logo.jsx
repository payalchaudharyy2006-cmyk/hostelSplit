export function Logo({ variant = 'dark', size = 'md' }) {
  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 24 : 20;

  return (
    <div className={`hs-logo hs-logo--${variant} hs-logo--${size}`}>
      <span className="hs-logo__mark" aria-hidden="true">
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="3" y="4" width="18" height="4.5" rx="2" fill="currentColor" />
          <rect x="3" y="11" width="8" height="9" rx="2" fill="currentColor" opacity="0.9" />
          <rect x="13" y="11" width="8" height="9" rx="2" fill="currentColor" opacity="0.65" />
        </svg>
      </span>
      <span className="hs-logo__text">HostelSplit</span>
    </div>
  );
}
