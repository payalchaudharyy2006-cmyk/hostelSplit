import { Logo } from './Logo.jsx';
import {
  DashboardIcon,
  HandshakeIcon,
  LogOutIcon,
  ReceiptIcon,
  ScaleIcon,
  SettingsIcon,
  UsersIcon,
  XIcon,
} from './icons.jsx';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: DashboardIcon },
  { id: 'groups', label: 'My Groups', icon: UsersIcon },
  { id: 'expenses', label: 'Expenses', icon: ReceiptIcon },
  { id: 'balances', label: 'Balances', icon: ScaleIcon },
  { id: 'settlements', label: 'Settlements', icon: HandshakeIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  onLogout,
  isOpen,
  onClose,
}) {
  const handleSelect = (id) => {
    onSelectSection(id);
    onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar__header">
          <Logo variant="light" size="sm" />
          <button
            type="button"
            className="sidebar__close"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <XIcon size={18} />
          </button>
        </div>

        <p className="sidebar__section-label">Menu</p>

        <nav className="sidebar__nav">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                className={`sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
                onClick={() => handleSelect(id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar__footer">
          <button
            type="button"
            className="sidebar__link sidebar__link--logout"
            onClick={onLogout}
          >
            <LogOutIcon size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
