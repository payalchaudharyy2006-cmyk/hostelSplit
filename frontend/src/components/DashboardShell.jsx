import { useState } from 'react';
import { Sidebar } from './Sidebar.jsx';
import { TopNavbar } from './TopNavbar.jsx';

export function DashboardShell({
  user,
  notifications = [],
  activeSection,
  onSelectSection,
  onLogout,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={onSelectSection}
        onLogout={onLogout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="app-main">
        <TopNavbar
          user={user}
          notifications={notifications}
          onOpenMenu={() => setSidebarOpen(true)}
        />
        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
