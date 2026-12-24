import { useMemo, useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import { SummaryCard } from '../components/SummaryCard.jsx';
import { formatCurrency, getInitials } from '../utils/formatters.js';

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'you-owe', label: 'You Owe' },
  { id: 'owes-you', label: 'Owes You' },
];

const ROLE_LABELS = {
  creditor: 'Creditor',
  debtor: 'Debtor',
  settled: 'Settled',
};

export function BalancesPage({
  balances = [],
  summary = null,
  groups = [],
  selectedGroupId = '',
  settlementPlan = null,
  planLoading = false,
  planError = '',
  loading = false,
  error = '',
  onSelectGroup,
  onRetry,
  onRetryPlan,
  onRecordFromPlan,
}) {
  const [activeFilter, setActiveFilter] = useState('all');

  const totals = useMemo(() => {
    const oweCount = balances.filter((item) => item.status === 'you-owe').length;
    const owedCount = balances.filter((item) => item.status === 'owes-you').length;

    const youOwe =
      summary?.youOwe ??
      balances
        .filter((item) => item.status === 'you-owe')
        .reduce((sum, item) => sum + item.amount, 0);
    const youAreOwed =
      summary?.youAreOwed ??
      balances
        .filter((item) => item.status === 'owes-you')
        .reduce((sum, item) => sum + item.amount, 0);
    const net = summary?.netBalance ?? youAreOwed - youOwe;

    return { youOwe, youAreOwed, net, oweCount, owedCount };
  }, [balances, summary]);

  const filteredBalances = useMemo(() => {
    if (activeFilter === 'all') return balances;
    return balances.filter((item) => item.status === activeFilter);
  }, [balances, activeFilter]);

  const filteredTotal = useMemo(() => {
    if (activeFilter === 'you-owe') return formatCurrency(totals.youOwe);
    if (activeFilter === 'owes-you') return formatCurrency(totals.youAreOwed);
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

  const memberBalances = settlementPlan?.memberBalances || [];
  const planTransactions = settlementPlan?.settlementPlan?.transactions || [];
  const planSummary = settlementPlan?.summary || null;
  const txCount = settlementPlan?.settlementPlan?.transactionCount || 0;
  const naiveCount = settlementPlan?.settlementPlan?.naiveTransactionCount || 0;

  return (
    <>
      <section className="dash-header" aria-labelledby="balances-title">
        <div>
          <h1 id="balances-title" className="dash-header__title">
            Balances
          </h1>
          <p className="dash-header__subtitle">
            Live balances, creditor/debtor breakdown, and greedy settlement optimization.
          </p>
        </div>
      </section>

      {error && (
        <Alert variant="error" title="Could not load balances">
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

      {/* Group Balance Breakdown & Greedy Settlement Plan */}
      <section className="dash-panel" aria-labelledby="group-plan-heading">
        <div className="dash-panel__header">
          <div className="balances-toolbar" style={{ width: '100%' }}>
            <div>
              <h2 id="group-plan-heading" className="dash-panel__title">
                Group Balance Breakdown &amp; Settlement Plan
              </h2>
              <p className="dash-panel__subtitle">
                Net balance = total paid − total share + completed settlements
              </p>
            </div>

            {groups.length > 0 && (
              <select
                aria-label="Select group for settlement plan"
                className="hs-select group-plan-select"
                value={selectedGroupId}
                onChange={(e) => onSelectGroup?.(e.target.value)}
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name} ({group.membersCount} members)
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {planError && (
          <div style={{ padding: '0 var(--space-6) var(--space-4)' }}>
            <Alert variant="error" title="Could not load group settlement plan">
              <span className="dash-notice">
                <span>{planError}</span>
                {onRetryPlan && (
                  <Button variant="secondary" size="sm" onClick={onRetryPlan}>
                    Retry
                  </Button>
                )}
              </span>
            </Alert>
          </div>
        )}

        {groups.length === 0 ? (
          <div className="balances-empty">
            <p className="balances-empty__title">No groups yet</p>
            <p className="balances-empty__text">
              Create or join a group to view member balances and optimized settlements.
            </p>
          </div>
        ) : planLoading ? (
          <div className="balances-empty">
            <p className="balances-empty__title">Calculating settlement plan...</p>
            <p className="balances-empty__text">
              Running greedy debt minimization in integer paise.
            </p>
          </div>
        ) : settlementPlan ? (
          <>
            <div className="plan-stats-strip">
              <span className="plan-stat-pill">
                Expenses: {formatCurrency(planSummary?.totalExpenses || 0)}
              </span>
              <span className="plan-stat-pill">
                Completed Settlements:{' '}
                {formatCurrency(planSummary?.totalCompletedSettlements || 0)}
              </span>
              <span className="plan-stat-pill plan-stat-pill--accent">
                {txCount === 0
                  ? '0 transfers needed'
                  : `${txCount} optimized ${txCount === 1 ? 'transfer' : 'transfers'}${
                      naiveCount > txCount ? ` (down from ${naiveCount})` : ''
                    }`}
              </span>
              {planSummary?.isBalanced && (
                <span className="plan-stat-pill">
                  Balanced: Debtors = Creditors ({formatCurrency(planSummary.totalDebtor || 0)})
                </span>
              )}
            </div>

            <div className="activity-table-wrap">
              <table className="activity-table">
                <thead>
                  <tr>
                    <th scope="col">Member</th>
                    <th scope="col">Total Paid</th>
                    <th scope="col">Total Share</th>
                    <th scope="col">Settled Adj.</th>
                    <th scope="col">Role</th>
                    <th scope="col">Net Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {memberBalances.map((member) => {
                    const adj =
                      (member.settlementPaidPaise - member.settlementReceivedPaise) / 100;
                    const adjLabel = `${adj > 0 ? '+' : adj < 0 ? '-' : ''}${formatCurrency(
                      Math.abs(adj)
                    )}`;
                    const netText = `${
                      member.netBalancePaise > 0
                        ? '+'
                        : member.netBalancePaise < 0
                          ? '-'
                          : ''
                    }${formatCurrency(Math.abs(member.netBalance))}`;

                    return (
                      <tr key={member.email}>
                        <td>
                          <div className="balance-member">
                            <span
                              className="balance-member__avatar"
                              aria-hidden="true"
                            >
                              {getInitials(member.name)}
                            </span>
                            <div>
                              <span className="balance-member__name">
                                {member.name}
                              </span>
                              {member.isFormer && (
                                <span className="plan-former-note">Former</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="activity-date">
                          {formatCurrency(member.totalPaid)}
                        </td>
                        <td className="activity-date">
                          {formatCurrency(member.totalShare)}
                        </td>
                        <td className="activity-date">{adjLabel}</td>
                        <td>
                          <span
                            className={`balance-status balance-status--${member.status}`}
                          >
                            {ROLE_LABELS[member.status] || 'Settled'}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`balance-amount balance-amount--${member.status}`}
                          >
                            {netText}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {planTransactions.length === 0 ? (
              <div className="balances-empty">
                <p className="balances-empty__title">Group is fully settled</p>
                <p className="balances-empty__text">
                  Every member in {settlementPlan.group.name} has a zero balance.
                </p>
              </div>
            ) : (
              <ul
                className="plan-transfers-list"
                aria-label="Optimized settlement transfers"
              >
                {planTransactions.map((tx) => (
                  <li key={tx.id} className="plan-transfer-card">
                    <div className="plan-transfer-card__flow">
                      <span className="plan-transfer-card__party">
                        {tx.fromName}
                      </span>
                      <span className="plan-transfer-card__verb">pays</span>
                      <span className="plan-transfer-card__party">
                        {tx.toName}
                      </span>
                    </div>
                    <div className="plan-transfer-card__right">
                      <span className="plan-transfer-card__amount">
                        {formatCurrency(tx.amount)}
                      </span>
                      {onRecordFromPlan && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            onRecordFromPlan(settlementPlan.group.id, tx)
                          }
                        >
                          Record Payment
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}
      </section>

      <section className="dash-panel" aria-labelledby="individual-balances-heading">
        <div className="dash-panel__header">
          <div className="balances-toolbar" style={{ width: '100%' }}>
            <div>
              <h2 id="individual-balances-heading" className="dash-panel__title">
                Your Pairwise Balances
              </h2>
              <p className="dash-panel__subtitle">
                Calculated net amounts per roommate across all your groups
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

        {loading ? (
          <div className="balances-empty">
            <p className="balances-empty__title">Loading balances...</p>
            <p className="balances-empty__text">
              Calculating who owes whom across your groups.
            </p>
          </div>
        ) : filteredBalances.length === 0 ? (
          <div className="balances-empty">
            <p className="balances-empty__title">
              {balances.length === 0
                ? 'All settled up'
                : 'No balances in this filter'}
            </p>
            <p className="balances-empty__text">
              {balances.length === 0
                ? 'Add an expense in a group to see calculated balances here.'
                : 'Try switching to another tab to view remaining balances.'}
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
            Showing{' '}
            <strong className="balances-footer__strong">
              {filteredBalances.length}
            </strong>{' '}
            of{' '}
            <strong className="balances-footer__strong">
              {balances.length}
            </strong>{' '}
            balance entries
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
