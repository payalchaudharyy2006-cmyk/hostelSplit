import { useEffect, useState } from 'react';
import { Alert } from './components/Alert.jsx';
import { AuthLayout } from './components/AuthLayout.jsx';
import { Button } from './components/Button.jsx';
import { DashboardShell } from './components/DashboardShell.jsx';
import { NAV_ITEMS } from './components/Sidebar.jsx';
import { PlusIcon, UsersIcon, XIcon } from './components/icons.jsx';
import {
  DEFAULT_USER,
  formatDisplayDate,
  MOCK_GROUPS,
  MOCK_SETTLEMENTS,
  RECENT_ACTIVITY,
} from './data/mockDashboardData.js';
import { AddExpensePage } from './pages/AddExpensePage.jsx';
import { BalancesPage } from './pages/BalancesPage.jsx';
import { CreateGroupPage } from './pages/CreateGroupPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { SettlementsPage } from './pages/SettlementsPage.jsx';
import { SignupPage } from './pages/SignupPage.jsx';

const ROUTES = {
  login: '#/login',
  signup: '#/signup',
  dashboard: '#/dashboard',
  groups: '#/groups',
  'create-group': '#/groups/create',
  expenses: '#/expenses',
  'add-expense': '#/expenses/add',
  balances: '#/balances',
  settlements: '#/settlements',
  settings: '#/settings',
};

const APP_SECTIONS = new Set([
  'dashboard',
  'groups',
  'create-group',
  'expenses',
  'add-expense',
  'balances',
  'settlements',
  'settings',
]);

const SECTION_DESCRIPTIONS = {
  settings:
    'Manage your profile, room details, currency, and notification preferences in the upcoming Settings module.',
};

function getInitialView() {
  const hash = window.location.hash;
  const match = Object.entries(ROUTES).find(([, value]) => value === hash);
  return match ? match[0] : 'login';
}

function deriveNameFromEmail(email) {
  const localPart = email.split('@')[0] || 'Student';
  const words = localPart.split(/[._-]+/).filter(Boolean);
  if (words.length === 0) return DEFAULT_USER.fullName;
  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function App() {
  const [view, setView] = useState(getInitialView);
  const [currentUser, setCurrentUser] = useState(DEFAULT_USER);
  const [groups, setGroups] = useState(MOCK_GROUPS);
  const [expenses, setExpenses] = useState(RECENT_ACTIVITY);
  const [settlements, setSettlements] = useState(MOCK_SETTLEMENTS);
  const [statusBanner, setStatusBanner] = useState(null);

  useEffect(() => {
    const handleHashChange = () => {
      setView(getInitialView());
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const titleMap = {
      login: 'Log In — HostelSplit',
      signup: 'Create Account — HostelSplit',
      dashboard: 'Dashboard — HostelSplit',
      groups: 'My Groups — HostelSplit',
      'create-group': 'Create a New Group — HostelSplit',
      expenses: 'Expenses — HostelSplit',
      'add-expense': 'Add Expense — HostelSplit',
      balances: 'Balances — HostelSplit',
      settlements: 'Settlements — HostelSplit',
      settings: 'Settings — HostelSplit',
    };
    document.title = titleMap[view] || 'HostelSplit';
  }, [view]);

  const navigate = (nextView) => {
    setView(nextView);
    window.location.hash = ROUTES[nextView] || ROUTES.login;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginSuccess = ({ email }) => {
    setCurrentUser({
      fullName: deriveNameFromEmail(email),
      email,
      roomLabel: DEFAULT_USER.roomLabel,
    });
    setStatusBanner(null);
    navigate('dashboard');
  };

  const handleSignupSuccess = ({ fullName, email }) => {
    setCurrentUser({
      fullName,
      email,
      roomLabel: DEFAULT_USER.roomLabel,
    });
    setStatusBanner(null);
    navigate('dashboard');
  };

  const handleLogout = () => {
    setCurrentUser(DEFAULT_USER);
    setStatusBanner(null);
    navigate('login');
  };

  const handleCreateGroup = (newGroup) => {
    setGroups((prev) => [newGroup, ...prev]);
    setStatusBanner({
      variant: 'success',
      title: `Group "${newGroup.name}" created`,
      message: `Added to your local groups (${newGroup.category}) with ${
        newGroup.membersCount
      } ${newGroup.membersCount === 1 ? 'member' : 'members'}.`,
    });
    navigate('groups');
  };

  const handleSaveExpense = (newExpense) => {
    setExpenses((prev) => [newExpense, ...prev]);
    setStatusBanner({
      variant: 'success',
      title: `Expense "${newExpense.title}" saved`,
      message: `${newExpense.amount} added to ${newExpense.groupName} (${
        newExpense.splitType === 'equal' ? 'Split Equally' : 'Custom Split'
      }).`,
    });
    navigate('expenses');
  };

  const handleMarkAsSettled = (settlementId) => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;
    const todayDisplay = formatDisplayDate(todayIso);

    setSettlements((prev) =>
      prev.map((item) =>
        item.id === settlementId
          ? {
              ...item,
              status: 'completed',
              settledDate: todayDisplay,
              method: 'Marked manually',
            }
          : item
      )
    );
  };

  if (APP_SECTIONS.has(view)) {
    const activeSidebarSection =
      view === 'create-group'
        ? 'groups'
        : view === 'add-expense'
          ? 'expenses'
          : view;
    const activeItem = NAV_ITEMS.find((item) => item.id === activeSidebarSection);
    const SectionIcon = activeItem?.icon;

    return (
      <DashboardShell
        user={currentUser}
        activeSection={activeSidebarSection}
        onSelectSection={(section) => {
          setStatusBanner(null);
          navigate(section);
        }}
        onLogout={handleLogout}
      >
        {view === 'dashboard' && (
          <DashboardPage
            groups={groups}
            expenses={expenses}
            onSelectSection={(section) => {
              setStatusBanner(null);
              navigate(section);
            }}
            onCreateGroup={() => {
              setStatusBanner(null);
              navigate('create-group');
            }}
            onAddExpense={() => {
              setStatusBanner(null);
              navigate('add-expense');
            }}
            statusBanner={statusBanner}
            onDismissBanner={() => setStatusBanner(null)}
          />
        )}

        {view === 'create-group' && (
          <CreateGroupPage
            onCreateGroup={handleCreateGroup}
            onCancel={() => navigate('groups')}
          />
        )}

        {view === 'add-expense' && (
          <AddExpensePage
            groups={groups}
            currentUser={currentUser}
            onSaveExpense={handleSaveExpense}
            onCancel={() => navigate('expenses')}
          />
        )}

        {view === 'groups' && (
          <>
            <section className="dash-header" aria-labelledby="groups-title">
              <div>
                <h1 id="groups-title" className="dash-header__title">
                  My Groups
                </h1>
                <p className="dash-header__subtitle">
                  Manage your {groups.length} active hostel, trip, and roommate groups.
                </p>
              </div>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setStatusBanner(null);
                  navigate('create-group');
                }}
              >
                <PlusIcon size={16} />
                <span>Create Group</span>
              </Button>
            </section>

            {statusBanner && (
              <Alert variant={statusBanner.variant} title={statusBanner.title}>
                <span className="dash-notice">
                  <span>{statusBanner.message}</span>
                  <button
                    type="button"
                    className="dash-notice__close"
                    onClick={() => setStatusBanner(null)}
                    aria-label="Dismiss notice"
                  >
                    <XIcon size={16} />
                  </button>
                </span>
              </Alert>
            )}

            <section className="groups-overview-grid" aria-label="All groups">
              {groups.map((group) => (
                <article key={group.id} className="group-overview-card">
                  <div className="group-overview-card__top">
                    <div className="group-card__left">
                      <span className="group-card__avatar" aria-hidden="true">
                        {group.initials}
                      </span>
                      <div className="group-card__info">
                        <h2 className="group-card__name">{group.name}</h2>
                        <span className="group-preview__badge">
                          {group.category || 'Hostel'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="group-overview-card__desc">
                    {group.description || 'Shared expenses group in HostelSplit.'}
                  </p>

                  <div className="group-overview-card__footer">
                    <span className="group-card__members">
                      <UsersIcon size={14} />
                      <span>
                        {group.membersCount}{' '}
                        {group.membersCount === 1 ? 'member' : 'members'}
                      </span>
                    </span>
                    <span
                      className={`group-balance group-balance--${group.balanceTone}`}
                    >
                      {group.netBalance}
                    </span>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

        {view === 'expenses' && (
          <>
            <section className="dash-header" aria-labelledby="expenses-title">
              <div>
                <h1 id="expenses-title" className="dash-header__title">
                  Expenses
                </h1>
                <p className="dash-header__subtitle">
                  {expenses.length} recorded expense entries across your hostel groups.
                </p>
              </div>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setStatusBanner(null);
                  navigate('add-expense');
                }}
              >
                <PlusIcon size={16} />
                <span>Add Expense</span>
              </Button>
            </section>

            {statusBanner && (
              <Alert variant={statusBanner.variant} title={statusBanner.title}>
                <span className="dash-notice">
                  <span>{statusBanner.message}</span>
                  <button
                    type="button"
                    className="dash-notice__close"
                    onClick={() => setStatusBanner(null)}
                    aria-label="Dismiss notice"
                  >
                    <XIcon size={16} />
                  </button>
                </span>
              </Alert>
            )}

            <section className="dash-panel" aria-label="Expense history">
              <div className="activity-table-wrap">
                <table className="activity-table">
                  <thead>
                    <tr>
                      <th scope="col">Expense</th>
                      <th scope="col">Group</th>
                      <th scope="col">Date</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <p className="activity-title">{item.title}</p>
                          <p className="activity-meta">{item.paidBy}</p>
                        </td>
                        <td>
                          <span className="activity-group-badge">
                            {item.groupName}
                          </span>
                        </td>
                        <td className="activity-date">{item.date}</td>
                        <td>
                          <span className="activity-amount">{item.amount}</span>
                          <span
                            className={`activity-amount-meta activity-amount-meta--${item.shareTone}`}
                          >
                            {item.shareLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {view === 'balances' && <BalancesPage />}

        {view === 'settlements' && (
          <SettlementsPage
            settlements={settlements}
            currentUserName={currentUser.fullName}
            onMarkAsSettled={handleMarkAsSettled}
          />
        )}

        {view !== 'dashboard' &&
          view !== 'create-group' &&
          view !== 'groups' &&
          view !== 'add-expense' &&
          view !== 'expenses' &&
          view !== 'balances' &&
          view !== 'settlements' && (
            <section className="placeholder-panel" aria-labelledby="module-heading">
              {SectionIcon && (
                <div className="placeholder-panel__icon" aria-hidden="true">
                  <SectionIcon size={24} />
                </div>
              )}
              <h1 id="module-heading" className="placeholder-panel__title">
                {activeItem?.label}
              </h1>
              <p className="placeholder-panel__desc">
                {SECTION_DESCRIPTIONS[view]}
              </p>
              <Button
                variant="primary"
                size="md"
                onClick={() => navigate('dashboard')}
              >
                Back to Dashboard
              </Button>
            </section>
          )}
      </DashboardShell>
    );
  }

  return (
    <AuthLayout>
      {view === 'signup' ? (
        <SignupPage
          onNavigateToLogin={() => navigate('login')}
          onSignupSuccess={handleSignupSuccess}
        />
      ) : (
        <LoginPage
          onNavigateToSignup={() => navigate('signup')}
          onLoginSuccess={handleLoginSuccess}
        />
      )}
    </AuthLayout>
  );
}

export default App;
