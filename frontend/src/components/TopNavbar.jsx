import { useEffect, useRef, useState } from 'react';
import { getInitials } from '../utils/formatters.js';
import { BellIcon, MenuIcon } from './icons.jsx';

export function TopNavbar({ user, notifications = [], onOpenMenu }) {
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  const firstName = user.fullName?.trim().split(/\s+/)[0] || 'Student';
  const initials = getInitials(user.fullName);

  useEffect(() => {
    if (!notifOpen) return undefined;

    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button
          type="button"
          className="topbar__menu-btn"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <MenuIcon size={20} />
        </button>

        <div className="topbar__greeting">
          <p className="topbar__title">Welcome back, {firstName}</p>
          <p className="topbar__subtitle">{user.roomLabel}</p>
        </div>
      </div>

      <div className="topbar__right">
        <div className="notif-wrapper" ref={notifRef}>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            aria-haspopup="true"
          >
            <BellIcon size={18} />
            {notifications.length > 0 && (
              <span className="icon-btn__dot" aria-hidden="true" />
            )}
          </button>

          {notifOpen && (
            <div className="notif-popover" role="region" aria-label="Recent notifications">
              <div className="notif-popover__header">
                <span>Notifications</span>
                <span className="notif-popover__count">
                  {notifications.length} {notifications.length === 1 ? 'new' : 'updates'}
                </span>
              </div>
              {notifications.length === 0 ? (
                <div className="notif-item">
                  <p className="notif-item__text">No new notifications yet.</p>
                  <p className="notif-item__time">You&apos;re all caught up</p>
                </div>
              ) : (
                <ul className="notif-list">
                  {notifications.map((item) => (
                    <li key={item.id} className="notif-item">
                      <p className="notif-item__text">{item.text}</p>
                      <p className="notif-item__time">{item.time}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="profile-chip" aria-label={`Signed in as ${user.fullName}`}>
          <span className="profile-chip__avatar" aria-hidden="true">
            {initials}
          </span>
          <div className="profile-chip__info">
            <span className="profile-chip__name">{user.fullName}</span>
            <span className="profile-chip__role">{user.email}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
