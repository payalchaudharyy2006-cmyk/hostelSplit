import { useMemo, useState } from 'react';
import { SummaryCard } from '../components/SummaryCard.jsx';
import {
  formatCurrency,
  getInitials,
  MOCK_BALANCES,
} from '../data/mockDashboardData.js';

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'you-owe', label: 'You Owe' },
  { id: 'owes-you', label: 'Owes You' },
];

export function BalancesPage({ balances = MOCK_BALANCES }) {
  const [activeFilter, setActiveFilter] = useState('all');

  const totals = useMemo(() => {
    const youOwe = balances
      .filter((item) => item.status === 'you-owe')
      .reduce((sum, item) => sum + item.amount, 0);
    const youAreOwed = balances
      .filter((item) => item.status === 'owes-you')
      .reduce((sum, item) => sum + item.amount, 0);
    const net = youAreOwed - youOwe;
    const oweCount = balances.filter((item) => item.status === 'you-owe').length;
    const owedCount = balances.filter((item) => item.status === 'owes-you').length;

    return { youOwe, youAreOwed, net, oweCount, owedCount };
  }, [balances]);

  const filteredBalances = useMemo(() => {
    if (activeFilter === 'all') return balances;
    return balances.filter((item) => item.status === activeFilter);
  }, [balances, activeFilter]);

  const filteredTotal = useMemo(() => {
    if (activeFilter === 'you-owe') {
      return formatCurrency(totals.youOwe);
    }
    if (activeFilter === 'owes-you') {
      return formatCurrency(totals.youAreOwed);
    }
    return `${totals.net > 0 ? '+' : totals.net < 0 ? '-' : ''}${formatCurrency(
      Math.abs(totals.net)
    )}`;
  }, [activeFilter, totals]);

  const getTabCount = (filterId) => {
    if (filterId === 'you-owe') return totals.oweCount;
    if (filterId === 'owes-you') return totals.owedCount;
    return balances.length;
  };

  const netLabel = `${
    totals.net > 0 ? '+' : totals.net < 0 ? '-' : ''
  }${formatCurrency(Math.abs(totals.net))}`;

  return (
    <>
      <section className="dash-header" aria-labelledby="balances-title">
        <div>
          <h1 id="balances-title" className="dash-header__title">
            Balances
          </h1>
          <p className="dash-header__subtitle">
            Track what you owe and what roommates owe you across all hostel groups.
          </p>
        </div>
      </section>

      <section className="summary-grid" aria-label="Balance overview">
        <SummaryCard
          label="Total Balance"
          value={netLabel}
          meta={
            totals.net > 0
              ? 'You are owed overall'
              : totals.net < 0
                ? 'You owe overall'
                : 'All settled up'
          }
          tone={totals.net >= 0 ? 'success' : 'error'}
          icon="wallet"
        />
        <SummaryCard
          label="You Owe"
          value={formatCurrency(totals.youOwe)}
          meta={`Across ${totals.oweCount} pending ${
            totals.oweCount === 1 ? 'balance' : 'balances'
          }`}
          tone="error"
          icon="owe"
        />
        <SummaryCard
          label="You Are Owed"
          value={formatCurrency(totals.youAreOwed)}
          meta={`From ${totals.owedCount} ${
            totals.owedCount === 1 ? 'roommate' : 'roommates'
          }`}
          tone="primary"
          icon="owed"
        />
      </section>

      <section className="dash-panel" aria-labelledby="individual-balances-heading">
        <div className="dash-panel__header">
          <div className="balances-toolbar" style={{ width: '100%' }}>
            <div>
              <h2 id="individual-balances-heading" className="dash-panel__title">
                Individual Balances
              </h2>
              <p className="dash-panel__subtitle">
                Sample balances per roommate and group
              </p>
            </div>

            <div
              className="filter-tabs"
              role="tablist"
              aria-label="Filter balances"
            >
              {FILTER_OPTIONS.map((option) => {
                const isActive = activeFilter === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`filter-tab ${
                      isActive ? 'filter-tab--active' : ''
                    }`}
                    onClick={() => setActiveFilter(option.id)}
                  >
                    <span>{option.label}</span>
                    <span className="filter-tab__count">
                      {getTabCount(option.id)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {filteredBalances.length === 0 ? (
          <div className="balances-empty">
            <p className="balances-empty__title">No balances in this filter</p>
            <p className="balances-empty__text">
              Try switching to another tab to view remaining balances.
            </p>
          </div>
        ) : (
          <div className="activity-table-wrap">
            <table className="activity-table">
              <thead>
                <tr>
                  <th scope="col">Member Name</th>
                  <th scope="col">Group Name</th>
                  <th scope="col">Status</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                {filteredBalances.map((item) => {
                  const isYouOwe = item.status === 'you-owe';
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="balance-member">
                          <span
                            className="balance-member__avatar"
                            aria-hidden="true"
                          >
                            {getInitials(item.memberName)}
                          </span>
                          <span className="balance-member__name">
                            {item.memberName}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="activity-group-badge">
                          {item.groupName}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`balance-status balance-status--${item.status}`}
                        >
                          {isYouOwe ? 'You owe' : 'Owes you'}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`balance-amount balance-amount--${item.status}`}
                        >
                          {isYouOwe ? '-' : '+'}
                          {formatCurrency(item.amount)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className="balances-footer">
          <span>
            Showing <strong className="balances-footer__strong">{filteredBalances.length}</strong> of{' '}
            <strong className="balances-footer__strong">{balances.length}</strong> balance entries
          </span>
          <span>
            {activeFilter === 'all'
              ? 'Net balance: '
              : activeFilter === 'you-owe'
                ? 'Total you owe: '
                : 'Total owed to you: '}
            <strong className="balances-footer__strong">{filteredTotal}</strong>
          </span>
        </footer>
      </section>
    </>
  );
}
