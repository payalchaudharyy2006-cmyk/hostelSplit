import { useCallback, useEffect, useState } from 'react';
import { Alert } from './components/Alert.jsx';
import { AuthLayout } from './components/AuthLayout.jsx';
import { Button } from './components/Button.jsx';
import { DashboardShell } from './components/DashboardShell.jsx';
import { NAV_ITEMS } from './components/Sidebar.jsx';
import { PlusIcon, UserPlusIcon, UsersIcon, XIcon } from './components/icons.jsx';
import { AddExpensePage } from './pages/AddExpensePage.jsx';
import { BalancesPage } from './pages/BalancesPage.jsx';
import { CreateGroupPage } from './pages/CreateGroupPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ExpensesPage } from './pages/ExpensesPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { SettlementsPage } from './pages/SettlementsPage.jsx';
import { SignupPage } from './pages/SignupPage.jsx';
import {
  api,
  getAuthToken,
  setAuthToken,
  setUnauthorizedHandler,
} from './services/api.js';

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

function App() {
  const [view, setView] = useState(getInitialView);
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(getAuthToken()));
  const [authNotice, setAuthNotice] = useState(null);

  const [dashboardData, setDashboardData] = useState({
    summaryStats: [],
    recentActivity: [],
    groups: [],
    settlementSummary: null,
  });
  const [groups, setGroups] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [expenseFilters, setExpenseFilters] = useState({
    groupId: '',
    startDate: '',
    endDate: '',
  });
  const [editingExpense, setEditingExpense] = useState(null);
  const [balancesData, setBalancesData] = useState({
    summary: null,
    balances: [],
  });
  const [settlementsData, setSettlementsData] = useState({
    summary: null,
    settlements: [],
  });
  const [selectedPlanGroupId, setSelectedPlanGroupId] = useState('');
  const [settlementPlan, setSettlementPlan] = useState(null);
  const [prefillSettlement, setPrefillSettlement] = useState(null);

  const [loadingMap, setLoadingMap] = useState({});
  const [errorMap, setErrorMap] = useState({});
  const [statusBanner, setStatusBanner] = useState(null);

  // Add Member modal state on My Groups page
  const [memberModalGroup, setMemberModalGroup] = useState(null);
  const [memberDraft, setMemberDraft] = useState({ name: '', email: '' });
  const [memberModalError, setMemberModalError] = useState('');
  const [memberSubmitting, setMemberSubmitting] = useState(false);

  // Join Group modal state on My Groups page
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [joinModalError, setJoinModalError] = useState('');
  const [joinSubmitting, setJoinSubmitting] = useState(false);

  const navigate = useCallback((nextView) => {
    setView(nextView);
    window.location.hash = ROUTES[nextView] || ROUTES.login;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const resetUserData = useCallback(() => {
    setDashboardData({
      summaryStats: [],
      recentActivity: [],
      groups: [],
      settlementSummary: null,
    });
    setGroups([]);
    setExpenses([]);
    setExpenseFilters({ groupId: '', startDate: '', endDate: '' });
    setEditingExpense(null);
    setBalancesData({ summary: null, balances: [] });
    setSettlementsData({ summary: null, settlements: [] });
    setSelectedPlanGroupId('');
    setSettlementPlan(null);
    setPrefillSettlement(null);
    setErrorMap({});
    setLoadingMap({});
    setStatusBanner(null);
  }, []);

  const handleSessionExpired = useCallback(
    (message) => {
      setAuthToken(null);
      setCurrentUser(null);
      resetUserData();
      setAuthNotice({
        variant: 'warning',
        title: 'Session expired',
        message: message || 'Your session expired. Please log in again.',
      });
      navigate('login');
    },
    [navigate, resetUserData]
  );

  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
    return () => setUnauthorizedHandler(null);
  }, [handleSessionExpired]);

  // Restore session from saved JWT on initial load
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    let cancelled = false;
    api.auth
      .me()
      .then((res) => {
        if (cancelled) return;
        setCurrentUser(res.user);
        setAuthNotice(null);
        const currentHashView = getInitialView();
        if (currentHashView === 'login' || currentHashView === 'signup') {
          navigate('dashboard');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setAuthToken(null);
        setCurrentUser(null);
        if (APP_SECTIONS.has(getInitialView())) {
          setAuthNotice({
            variant: 'warning',
            title: 'Please log in',
            message: 'Your saved session is no longer valid. Please log in again.',
          });
          navigate('login');
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  // Listen to browser hash changes
  useEffect(() => {
    const handleHashChange = () => {
      setView(getInitialView());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Protect authenticated routes
  useEffect(() => {
    if (authChecking) return;
    if (!currentUser && APP_SECTIONS.has(view)) {
      navigate('login');
    }
  }, [authChecking, currentUser, view, navigate]);

  // Dynamic document title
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

  const setKeyState = (setter, key, value) => {
    setter((prev) => ({ ...prev, [key]: value }));
  };

  const loadDashboard = useCallback(async () => {
    setKeyState(setLoadingMap, 'dashboard', true);
    setKeyState(setErrorMap, 'dashboard', '');
    try {
      const res = await api.dashboard.get();
      setDashboardData({
        summaryStats: res.summaryStats || [],
        recentActivity: res.recentActivity || [],
        groups: res.groups || [],
        settlementSummary: res.settlementSummary || null,
      });
    } catch (err) {
      setKeyState(setErrorMap, 'dashboard', err.message);
    } finally {
      setKeyState(setLoadingMap, 'dashboard', false);
    }
  }, []);

  const loadGroups = useCallback(async () => {
    setKeyState(setLoadingMap, 'groups', true);
    setKeyState(setErrorMap, 'groups', '');
    try {
      const res = await api.groups.list();
      const loaded = res.groups || [];
      setGroups(loaded);
      setSelectedPlanGroupId((prev) =>
        prev && loaded.some((g) => g.id === prev) ? prev : loaded[0]?.id || ''
      );
    } catch (err) {
      setKeyState(setErrorMap, 'groups', err.message);
    } finally {
      setKeyState(setLoadingMap, 'groups', false);
    }
  }, []);

  const loadSettlementPlan = useCallback(async (groupId) => {
    if (!groupId) {
      setSettlementPlan(null);
      return;
    }
    setKeyState(setLoadingMap, 'plan', true);
    setKeyState(setErrorMap, 'plan', '');
    try {
      const res = await api.settlements.plan(groupId);
      setSettlementPlan(res);
    } catch (err) {
      setKeyState(setErrorMap, 'plan', err.message);
    } finally {
      setKeyState(setLoadingMap, 'plan', false);
    }
  }, []);

  const loadExpenses = useCallback(async (overrideFilters) => {
    setKeyState(setLoadingMap, 'expenses', true);
    setKeyState(setErrorMap, 'expenses', '');
    try {
      const res = await api.expenses.list(overrideFilters);
      setExpenses(res.expenses || []);
    } catch (err) {
      setKeyState(setErrorMap, 'expenses', err.message);
    } finally {
      setKeyState(setLoadingMap, 'expenses', false);
    }
  }, []);

  const loadBalances = useCallback(async () => {
    setKeyState(setLoadingMap, 'balances', true);
    setKeyState(setErrorMap, 'balances', '');
    try {
      const res = await api.balances.list('all');
      setBalancesData({
        summary: res.summary || null,
        balances: res.balances || [],
      });
    } catch (err) {
      setKeyState(setErrorMap, 'balances', err.message);
    } finally {
      setKeyState(setLoadingMap, 'balances', false);
    }
  }, []);

  const loadSettlements = useCallback(async () => {
    setKeyState(setLoadingMap, 'settlements', true);
    setKeyState(setErrorMap, 'settlements', '');
    try {
      const res = await api.settlements.list('all');
      setSettlementsData({
        summary: res.summary || null,
        settlements: res.settlements || [],
      });
    } catch (err) {
      setKeyState(setErrorMap, 'settlements', err.message);
    } finally {
      setKeyState(setLoadingMap, 'settlements', false);
    }
  }, []);

  // Load real data for the active section
  useEffect(() => {
    if (!currentUser || authChecking) return;

    if (view === 'dashboard') {
      loadDashboard();
    } else if (view === 'groups' || view === 'add-expense') {
      loadGroups();
    } else if (view === 'expenses') {
      loadExpenses(expenseFilters);
      loadGroups();
    } else if (view === 'balances') {
      loadBalances();
      loadGroups();
    } else if (view === 'settlements') {
      loadSettlements();
      loadGroups();
    }
  }, [
    currentUser,
    authChecking,
    view,
    loadDashboard,
    loadGroups,
    loadExpenses,
    loadBalances,
    loadSettlements,
    expenseFilters,
  ]);

  useEffect(() => {
    if (!currentUser || authChecking) return;
    if ((view === 'balances' || view === 'settlements') && selectedPlanGroupId) {
      loadSettlementPlan(selectedPlanGroupId);
    }
  }, [currentUser, authChecking, view, selectedPlanGroupId, loadSettlementPlan]);

  const handleLoginSuccess = async ({ email, password, rememberMe }) => {
    const res = await api.auth.login({ email, password });
    setAuthToken(res.token, { remember: rememberMe });
    setCurrentUser(res.user);
    setAuthNotice(null);
    setStatusBanner(null);
    navigate('dashboard');
  };

  const handleSignupSuccess = async ({ fullName, email, password }) => {
    const res = await api.auth.signup({ fullName, email, password });
    setAuthToken(res.token, { remember: true });
    setCurrentUser(res.user);
    setAuthNotice(null);
    setStatusBanner(null);
    navigate('dashboard');
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    resetUserData();
    setAuthNotice(null);
    navigate('login');
  };

  const handleCreateGroup = async (payload) => {
    const res = await api.groups.create(payload);
    const created = res.group;
    setStatusBanner({
      variant: 'success',
      title: `Group "${created.name}" created`,
      message: `Saved to MongoDB (${created.category}) with ${created.membersCount} ${
        created.membersCount === 1 ? 'member' : 'members'
      }.`,
    });
    navigate('groups');
    loadGroups();
  };

  const handleOpenAddMember = (group) => {
    setMemberModalGroup(group);
    setMemberDraft({ name: '', email: '' });
    setMemberModalError('');
  };

  const handleOpenJoinGroup = () => {
    setJoinModalOpen(true);
    setInviteCodeInput('');
    setJoinModalError('');
  };

  const handleJoinGroupSubmit = async (event) => {
    event.preventDefault();
    setJoinModalError('');
    const code = inviteCodeInput.trim().toUpperCase();
    if (code.length < 6) {
      setJoinModalError('Please enter a valid invite code (at least 6 characters).');
      return;
    }

    setJoinSubmitting(true);
    try {
      const res = await api.groups.join(code);
      setJoinModalOpen(false);
      setStatusBanner({
        variant: 'success',
        title: `Joined "${res.group.name}"`,
        message: `You are now a member of ${res.group.name} (${res.group.membersCount} ${
          res.group.membersCount === 1 ? 'member' : 'members'
        }).`,
      });
      loadGroups();
    } catch (err) {
      setJoinModalError(err.message || 'Could not join group with that invite code.');
    } finally {
      setJoinSubmitting(false);
    }
  };

  const handleCopyInviteCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setStatusBanner({
        variant: 'info',
        title: 'Invite code copied',
        message: `Share "${code}" with roommates so they can join this group.`,
      });
    } catch {
      setStatusBanner({
        variant: 'info',
        title: `Invite code: ${code}`,
        message: 'Copy this code and share it with your roommates.',
      });
    }
  };

  const handleAddMemberSubmit = async (event) => {
    event.preventDefault();
    if (!memberModalGroup) return;
    setMemberModalError('');

    const name = memberDraft.name.trim();
    const email = memberDraft.email.trim();
    if (name.length < 2 || !email) {
      setMemberModalError('Please enter both member name and email.');
      return;
    }

    setMemberSubmitting(true);
    try {
      const res = await api.groups.addMember(memberModalGroup.id, {
        name,
        email,
      });
      setGroups((prev) =>
        prev.map((g) => (g.id === res.group.id ? res.group : g))
      );
      setStatusBanner({
        variant: 'success',
        title: 'Member added',
        message: `${name} was added to "${res.group.name}".`,
      });
      setMemberModalGroup(null);
    } catch (err) {
      setMemberModalError(err.message || 'Could not add member.');
    } finally {
      setMemberSubmitting(false);
    }
  };

  const handleExpenseFilterChange = (patch) => {
    const next = { ...expenseFilters, ...patch };
    setExpenseFilters(next);
    loadExpenses(next);
  };

  const handleClearExpenseFilters = () => {
    const cleared = { groupId: '', startDate: '', endDate: '' };
    setExpenseFilters(cleared);
    loadExpenses(cleared);
  };

  const handleStartEditExpense = (expense) => {
    setStatusBanner(null);
    setEditingExpense(expense);
    navigate('add-expense');
  };

  const handleSaveExpense = async (payload, expenseBeingEdited) => {
    if (expenseBeingEdited) {
      const res = await api.expenses.update(expenseBeingEdited.id, payload);
      const updated = res.expense;
      const splitName =
        updated.splitType === 'equal'
          ? 'Equal Split'
          : updated.splitType === 'percentage'
            ? 'Percentage Split'
            : 'Exact Amount';
      setEditingExpense(null);
      setStatusBanner({
        variant: 'success',
        title: `Expense "${updated.title}" updated`,
        message: `${updated.amount} saved in ${updated.groupName} (${splitName}). Balances recalculated.`,
      });
      navigate('expenses');
      await Promise.all([
        loadExpenses(expenseFilters),
        loadBalances(),
        loadDashboard(),
      ]);
      return;
    }

    const res = await api.expenses.create(payload);
    const created = res.expense;
    const splitName =
      created.splitType === 'equal'
        ? 'Equal Split'
        : created.splitType === 'percentage'
          ? 'Percentage Split'
          : 'Exact Amount';
    setStatusBanner({
      variant: 'success',
      title: `Expense "${created.title}" saved`,
      message: `${created.amount} added to ${created.groupName} (${splitName}).`,
    });
    navigate('expenses');
    await Promise.all([
      loadExpenses(expenseFilters),
      loadBalances(),
      loadDashboard(),
    ]);
  };

  const handleCreateSettlement = async (payload) => {
    await api.settlements.create(payload);
    await Promise.all([
      loadSettlements(),
      loadBalances(),
      loadDashboard(),
      loadSettlementPlan(payload.groupId || selectedPlanGroupId),
    ]);
  };

  const handleMarkAsSettled = async (settlementId) => {
    await api.settlements.markSettled(settlementId, 'Marked manually');
    await Promise.all([
      loadSettlements(),
      loadBalances(),
      loadDashboard(),
      loadSettlementPlan(selectedPlanGroupId),
    ]);
  };

  const handleRecordFromPlan = (groupId, tx) => {
    setSelectedPlanGroupId(groupId);
    setPrefillSettlement({
      groupId,
      fromEmail: tx.fromEmail,
      toEmail: tx.toEmail,
      amount: tx.amount,
      note: 'Settlement per optimized plan',
    });
    navigate('settlements');
  };

  if (authChecking) {
    return (
      <AuthLayout>
        <section className="hs-card auth-card" aria-live="polite">
          <header className="auth-header">
            <h2 className="auth-title">Restoring session...</h2>
            <p className="auth-subtitle">
              Verifying your HostelSplit account with the server.
            </p>
          </header>
        </section>
      </AuthLayout>
    );
  }

  if (currentUser && APP_SECTIONS.has(view)) {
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
            summaryStats={dashboardData.summaryStats}
            groups={dashboardData.groups}
            expenses={dashboardData.recentActivity}
            settlementSummary={dashboardData.settlementSummary}
            loading={Boolean(loadingMap.dashboard)}
            error={errorMap.dashboard || ''}
            onRetry={loadDashboard}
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
              setEditingExpense(null);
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
            key={editingExpense ? `edit-${editingExpense.id}` : 'new-expense'}
            groups={groups}
            editingExpense={editingExpense}
            onSaveExpense={handleSaveExpense}
            onCancel={() => {
              setEditingExpense(null);
              navigate('expenses');
            }}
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
                  Manage your {groups.length} active hostel, trip, and roommate{' '}
                  {groups.length === 1 ? 'group' : 'groups'}.
                </p>
              </div>
              <div className="quick-actions">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleOpenJoinGroup}
                >
                  <span>Join Group</span>
                </Button>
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
              </div>
            </section>

            {errorMap.groups && (
              <Alert variant="error" title="Could not load groups">
                <span className="dash-notice">
                  <span>{errorMap.groups}</span>
                  <Button variant="secondary" size="sm" onClick={loadGroups}>
                    Retry
                  </Button>
                </span>
              </Alert>
            )}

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

            {loadingMap.groups ? (
              <section className="dash-panel" aria-live="polite">
                <div className="balances-empty">
                  <p className="balances-empty__title">Loading groups...</p>
                  <p className="balances-empty__text">
                    Fetching your hostel groups from the server.
                  </p>
                </div>
              </section>
            ) : groups.length === 0 ? (
              <section className="dash-panel">
                <div className="balances-empty">
                  <p className="balances-empty__title">No groups yet</p>
                  <p className="balances-empty__text">
                    Create your first group to start adding members and splitting expenses.
                  </p>
                </div>
              </section>
            ) : (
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
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenAddMember(group)}
                      >
                        <UserPlusIcon size={14} />
                        <span>Add Member</span>
                      </Button>
                    </div>

                    <p className="group-overview-card__desc">
                      {group.description || 'Shared expenses group in HostelSplit.'}
                    </p>

                    {Array.isArray(group.members) && group.members.length > 0 && (
                      <div className="group-member-chips" aria-label="Group members">
                        {group.members.map((member) => (
                          <span key={member.id || member.email} className="group-member-chip">
                            {member.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {group.inviteCode && (
                      <div className="group-invite-row">
                        <span>
                          Invite:{' '}
                          <span className="group-invite-row__code">
                            {group.inviteCode}
                          </span>
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopyInviteCode(group.inviteCode)}
                        >
                          Copy
                        </Button>
                      </div>
                    )}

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
            )}

            {memberModalGroup && (
              <div
                className="hs-modal-backdrop"
                onClick={() => !memberSubmitting && setMemberModalGroup(null)}
                role="presentation"
              >
                <div
                  className="hs-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="add-member-modal-title"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="hs-modal__header">
                    <div>
                      <h2 id="add-member-modal-title" className="hs-modal__title">
                        Add Member
                      </h2>
                      <p className="hs-modal__subtitle">
                        {memberModalGroup.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="hs-modal__close"
                      onClick={() => setMemberModalGroup(null)}
                      aria-label="Close add member dialog"
                    >
                      <XIcon size={18} />
                    </button>
                  </div>

                  <form onSubmit={handleAddMemberSubmit} noValidate>
                    <div className="hs-modal__body">
                      {memberModalError && (
                        <Alert variant="error" title="Could not add member">
                          {memberModalError}
                        </Alert>
                      )}
                      <div className="hs-field">
                        <label className="hs-label" htmlFor="modal-member-name">
                          Member Name
                        </label>
                        <input
                          id="modal-member-name"
                          type="text"
                          className="hs-input"
                          placeholder="e.g., Kabir Mehta"
                          value={memberDraft.name}
                          onChange={(e) =>
                            setMemberDraft((p) => ({ ...p, name: e.target.value }))
                          }
                        />
                      </div>
                      <div className="hs-field">
                        <label className="hs-label" htmlFor="modal-member-email">
                          Member Email
                        </label>
                        <input
                          id="modal-member-email"
                          type="email"
                          className="hs-input"
                          placeholder="kabir@hostel.edu"
                          value={memberDraft.email}
                          onChange={(e) =>
                            setMemberDraft((p) => ({ ...p, email: e.target.value }))
                          }
                        />
                      </div>
                    </div>

                    <div className="hs-modal__footer">
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        onClick={() => setMemberModalGroup(null)}
                        disabled={memberSubmitting}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        disabled={memberSubmitting}
                      >
                        {memberSubmitting ? 'Adding...' : 'Add Member'}
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {joinModalOpen && (
              <div
                className="hs-modal-backdrop"
                onClick={() => !joinSubmitting && setJoinModalOpen(false)}
                role="presentation"
              >
                <div
                  className="hs-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="join-group-modal-title"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="hs-modal__header">
                    <div>
                      <h2 id="join-group-modal-title" className="hs-modal__title">
                        Join a Group
                      </h2>
                      <p className="hs-modal__subtitle">
                        Enter the invite code shared by your group creator
                      </p>
                    </div>
                    <button
                      type="button"
                      className="hs-modal__close"
                      onClick={() => setJoinModalOpen(false)}
                      aria-label="Close join group dialog"
                    >
                      <XIcon size={18} />
                    </button>
                  </div>

                  <form onSubmit={handleJoinGroupSubmit} noValidate>
                    <div className="hs-modal__body">
                      {joinModalError && (
                        <Alert variant="error" title="Could not join group">
                          {joinModalError}
                        </Alert>
                      )}
                      <div className="hs-field">
                        <label className="hs-label" htmlFor="join-invite-code">
                          Invite Code
                        </label>
                        <input
                          id="join-invite-code"
                          type="text"
                          className="hs-input"
                          placeholder="e.g., A1B2C3D4"
                          value={inviteCodeInput}
                          onChange={(e) =>
                            setInviteCodeInput(e.target.value.toUpperCase())
                          }
                          autoComplete="off"
                        />
                      </div>
                    </div>

                    <div className="hs-modal__footer">
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        onClick={() => setJoinModalOpen(false)}
                        disabled={joinSubmitting}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        disabled={joinSubmitting}
                      >
                        {joinSubmitting ? 'Joining...' : 'Join Group'}
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </>
        )}

        {view === 'expenses' && (
          <ExpensesPage
            expenses={expenses}
            groups={groups}
            filters={expenseFilters}
            loading={Boolean(loadingMap.expenses)}
            error={errorMap.expenses || ''}
            statusBanner={statusBanner}
            onDismissBanner={() => setStatusBanner(null)}
            onFilterChange={handleExpenseFilterChange}
            onClearFilters={handleClearExpenseFilters}
            onRetry={() => loadExpenses(expenseFilters)}
            onAddExpense={() => {
              setStatusBanner(null);
              setEditingExpense(null);
              navigate('add-expense');
            }}
            onEditExpense={handleStartEditExpense}
          />
        )}

        {view === 'balances' && (
          <BalancesPage
            balances={balancesData.balances}
            summary={balancesData.summary}
            groups={groups}
            selectedGroupId={selectedPlanGroupId}
            settlementPlan={settlementPlan}
            planLoading={Boolean(loadingMap.plan)}
            planError={errorMap.plan || ''}
            loading={Boolean(loadingMap.balances)}
            error={errorMap.balances || ''}
            onSelectGroup={(gid) => setSelectedPlanGroupId(gid)}
            onRetry={loadBalances}
            onRetryPlan={() => loadSettlementPlan(selectedPlanGroupId)}
            onRecordFromPlan={handleRecordFromPlan}
          />
        )}

        {view === 'settlements' && (
          <SettlementsPage
            settlements={settlementsData.settlements}
            summary={settlementsData.summary}
            groups={groups}
            selectedGroupId={selectedPlanGroupId}
            settlementPlan={settlementPlan}
            planLoading={Boolean(loadingMap.plan)}
            planError={errorMap.plan || ''}
            prefillSettlement={prefillSettlement}
            onClearPrefill={() => setPrefillSettlement(null)}
            onSelectGroup={(gid) => setSelectedPlanGroupId(gid)}
            onRetryPlan={() => loadSettlementPlan(selectedPlanGroupId)}
            currentUser={currentUser}
            loading={Boolean(loadingMap.settlements)}
            error={errorMap.settlements || ''}
            onRetry={loadSettlements}
            onCreateSettlement={handleCreateSettlement}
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
          onNavigateToLogin={() => {
            setAuthNotice(null);
            navigate('login');
          }}
          onSignupSuccess={handleSignupSuccess}
        />
      ) : (
        <LoginPage
          onNavigateToSignup={() => {
            setAuthNotice(null);
            navigate('signup');
          }}
          onLoginSuccess={handleLoginSuccess}
          notice={authNotice}
        />
      )}
    </AuthLayout>
  );
}

export default App;
