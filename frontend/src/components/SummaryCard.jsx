import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CheckCircleIcon,
  HandshakeIcon,
  WalletIcon,
} from './icons.jsx';

const ICON_MAP = {
  wallet: WalletIcon,
  owe: ArrowUpRightIcon,
  owed: ArrowDownLeftIcon,
  pending: HandshakeIcon,
  completed: CheckCircleIcon,
};

export function SummaryCard({ label, value, meta, tone = 'primary', icon = 'wallet' }) {
  const Icon = ICON_MAP[icon] || WalletIcon;
  const valueToneClass =
    tone === 'success'
      ? 'summary-card__value--success'
      : tone === 'error'
        ? 'summary-card__value--error'
        : tone === 'warning'
          ? 'summary-card__value--warning'
          : '';

  return (
    <article className="summary-card">
      <div className="summary-card__top">
        <h3 className="summary-card__label">{label}</h3>
        <span className={`summary-card__icon summary-card__icon--${tone}`} aria-hidden="true">
          <Icon size={20} />
        </span>
      </div>
      <p className={`summary-card__value ${valueToneClass}`.trim()}>{value}</p>
      <p className="summary-card__meta">{meta}</p>
    </article>
  );
}
