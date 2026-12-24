import { useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import { SummaryCard } from '../components/SummaryCard.jsx';
import {
  ChevronRightIcon,
  PlusIcon,
  UsersIcon,
  XIcon,
} from '../components/icons.jsx';

const EMPTY_SUMMARY_STATS = [
  {
    id: 'total-balance',
    label: 'Total Balance',
    value: '₹0',
    meta: 'Overall net balance across 0 groups',
    tone: 'success',
    icon: 'wallet',
  },
  {
    id: 'you-owe',
    label: 'You Owe',
    value: '₹0',
    meta: 'Across 0 pending balances',
    tone: 'error',
    icon: 'owe',
  },
  {
    id: 'you-are-owed',
    label: 'You Are Owed',
    value: '₹0',
    meta: 'From 0 roommates',
    tone: 'primary',
    icon: 'owed',
  },
];

export function DashboardPage({
  summaryStats = EMPTY_SUMMARY_STATS,
  groups = [],
  expenses = [],
  settlementSummary = null,
  loading = false,
  error = '',
  onRetry,
  onSelectSection,
  onCreateGroup,
  onAddExpense,
  statusBanner,
  onDismissBanner,
}) {
  const [notice, setNotice] = useState(null);

  const activeBanner = notice || statusBanner;
  const dismissActiveBanner = () => {
    if (notice) {
      setNotice(null);
    } else if (onDismissBanner) {
      onDismissBanner();
    }
  };

  const statsToRender = summaryStats.length ? summaryStats : EMPTY_SUMMARY_STATS;

  return (
    <>
      <section className="dash-header" aria-labelledby="dashboard-title">
        <div>
          <h1 id="dashboard-title" className="dash-header__title">
            Dashboard
          </h1>
          <p className="dash-header__subtitle">
            Overview of your hostel balances, recent expenses, and active groups.
          </p>
        </div>

        <div className="quick-actions" aria-label="Quick actions">
          <Button
            variant="secondary"
            size="md"
            onClick={onCreateGroup}
          >
            <PlusIcon size={16} />
            <span>Create Group</span>
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={onAddExpense}
          >
            <PlusIcon size={16} />
            <span>Add Expense</span>
          </Button>
        </div>
      </section>

      {activeBanner && (
        <Alert variant={activeBanner.variant} title={activeBanner.title}>
          <span className="dash-notice">
            <span>{activeBanner.message}</span>
            <button
              type="button"
              className="dash-notice__close"
              onClick={dismissActiveBanner}
              aria-label="Dismiss notice"
            >
              <XIcon size={16} />
            </button>
          </span>
        </Alert>
      )}

      {error && (
        <Alert variant="error" title="Could not load dashboard">
          <span className="dash-notice">
            <span>{error}</span>
            {onRetry && (
              <Button variant="secondary" size="sm" onClick={onRetry}>
                Retry
              </Button>
            )}
          </span>
        </Alert>
      )}

      {loading ? (
        <section className="dash-panel" aria-live="polite">
          <div className="balances-empty">
            <p className="balances-empty__title">Loading dashboard...</p>
            <p className="balances-empty__text">
              Fetching your live balances, recent expenses, and groups.
            </p>
          </div>
        </section>
      ) : (
        <>
          <section className="summary-grid" aria-label="Balance summary">
            {statsToRender.map((stat) => (
              <SummaryCard
                key={stat.id}
                label={stat.label}
                value={stat.value}
                meta={stat.meta}
                tone={stat.tone}
                icon={stat.icon}
              />
            ))}
          </section>

          {settlementSummary && settlementSummary.pendingCount > 0 && (
            <Alert variant="info" title="Pending settlements">
              <span className="dash-notice">
                <span>
                  You have {settlementSummary.pendingCount} pending{' '}
                  {settlementSummary.pendingCount === 1
                    ? 'settlement'
                    : 'settlements'}{' '}
                  worth ₹{settlementSummary.totalToSettle.toLocaleString('en-IN')}.
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onSelectSection('settlements')}
                >
                  View settlements
                </Button>
              </span>
            </Alert>
          )}

          <div className="dash-grid">
            <section className="dash-panel" aria-labelledby="recent-activity-heading">
              <div className="dash-panel__header">
                <div>
                  <h2 id="recent-activity-heading" className="dash-panel__title">
                    Recent Activity
                  </h2>
                  <p className="dash-panel__subtitle">
                    Latest expense entries across your hostel groups
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onSelectSection('expenses')}
                >
                  View all
                </Button>
              </div>

              {expenses.length === 0 ? (
                <div className="balances-empty">
                  <p className="balances-empty__title">No expenses yet</p>
                  <p className="balances-empty__text">
                    Add your first shared expense to see recent activity here.
                  </p>
                </div>
              ) : (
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
                      {expenses.slice(0, 5).map((item) => (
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
              )}
            </section>

            <section className="dash-panel" aria-labelledby="my-groups-heading">
              <div className="dash-panel__header">
                <div>
                  <h2 id="my-groups-heading" className="dash-panel__title">
                    My Groups
                  </h2>
                  <p className="dash-panel__subtitle">
                    {groups.length} active hostel{' '}
                    {groups.length === 1 ? 'group' : 'groups'}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onCreateGroup}
                >
                  <PlusIcon size={14} />
                  <span>Add Group</span>
                </Button>
              </div>

              {groups.length === 0 ? (
                <div className="balances-empty">
                  <p className="balances-empty__title">No groups yet</p>
                  <p className="balances-empty__text">
                    Create a hostel group to start tracking shared expenses.
                  </p>
                </div>
              ) : (
                <div className="groups-body">
                  {groups.map((group) => (
                    <button
                      key={group.id}
                      type="button"
                      className="group-card"
                      onClick={() => onSelectSection('groups')}
                    >
                      <div className="group-card__left">
                        <span className="group-card__avatar" aria-hidden="true">
                          {group.initials}
                        </span>
                        <div className="group-card__info">
                          <p className="group-card__name">{group.name}</p>
                          <p className="group-card__members">
                            <UsersIcon size={13} />
                            <span>
                              {group.membersCount}{' '}
                              {group.membersCount === 1 ? 'member' : 'members'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="group-card__right">
                        <span
                          className={`group-balance group-balance--${group.balanceTone}`}
                        >
                          {group.netBalance}
                        </span>
                        <ChevronRightIcon size={16} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
