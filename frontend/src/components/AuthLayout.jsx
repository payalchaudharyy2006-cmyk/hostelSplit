import { Logo } from './Logo.jsx';
import { ShieldCheckIcon, SplitIcon, UsersIcon } from './icons.jsx';

const HIGHLIGHTS = [
  {
    icon: SplitIcon,
    title: 'Clear expense splitting',
    description: 'Divide groceries, Wi-Fi, electricity, and room supplies fairly.',
  },
  {
    icon: UsersIcon,
    title: 'Built for hostel rooms',
    description: 'Keep balances transparent across every roommate and flatmate.',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Simple settlements',
    description: 'Track who owes whom and settle monthly dues without confusion.',
  },
];

export function AuthLayout({ children }) {
  return (
    <div className="auth-shell">
      <aside className="auth-brand" aria-label="About HostelSplit">
        <div className="auth-brand__top">
          <Logo variant="light" size="md" />
        </div>

        <div className="auth-brand__body">
          <div className="auth-brand__badge">Hostel Expense Sharing</div>
          <h1 className="auth-brand__title">
            Shared hostel expenses, settled effortlessly.
          </h1>
          <p className="auth-brand__subtitle">
            One calm workspace to log daily room bills, track fair shares, and
            keep every roommate on the same page.
          </p>

          <ul className="auth-highlights">
            {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
              <li key={title} className="auth-highlight">
                <span className="auth-highlight__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <p className="auth-highlight__title">{title}</p>
                  <p className="auth-highlight__desc">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="auth-brand__footer">
          HostelSplit &middot; Hostel Expense Sharing &amp; Settlement
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-container">
          <div className="auth-mobile-brand">
            <Logo variant="dark" size="lg" />
          </div>
          {children}
          <p className="auth-meta">
            Module 1 UI preview &middot; Backend authentication is not connected yet.
          </p>
        </div>
      </main>
    </div>
  );
}
