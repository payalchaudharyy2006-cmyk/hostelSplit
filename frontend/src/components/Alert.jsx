import { AlertCircleIcon, CheckCircleIcon, InfoIcon } from './icons.jsx';

const ICON_MAP = {
  success: CheckCircleIcon,
  warning: AlertCircleIcon,
  error: AlertCircleIcon,
  info: InfoIcon,
};

export function Alert({ variant = 'info', title, children, className = '' }) {
  const Icon = ICON_MAP[variant] || InfoIcon;
  const role = variant === 'error' ? 'alert' : 'status';

  return (
    <div className={`hs-alert hs-alert--${variant} ${className}`.trim()} role={role}>
      <span className="hs-alert__icon">
        <Icon size={18} />
      </span>
      <div className="hs-alert__content">
        {title && <p className="hs-alert__title">{title}</p>}
        {children && <p className="hs-alert__message">{children}</p>}
      </div>
    </div>
  );
}
