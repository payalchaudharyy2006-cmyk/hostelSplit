import { Fragment, useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import {
  ChevronDownIcon,
  EditIcon,
  PlusIcon,
  XIcon,
} from '../components/icons.jsx';
import { formatCurrency } from '../utils/formatters.js';

const SPLIT_TYPE_LABELS = {
  equal: 'Equal Split',
  custom: 'Exact Amount',
  percentage: 'Percentage',
};

export function ExpensesPage({
  expenses = [],
  groups = [],
  filters = { groupId: '', startDate: '', endDate: '' },
  loading = false,
  error = '',
  statusBanner = null,
  onDismissBanner,
  onFilterChange,
  onClearFilters,
  onRetry,
  onAddExpense,
  onEditExpense,
}) {
  const [expandedId, setExpandedId] = useState(null);

  const hasActiveFilters = Boolean(
    filters.groupId || filters.startDate || filters.endDate
  );

  const toggleExpanded = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <>
      <section className="dash-header" aria-labelledby="expenses-title">
        <div>
          <h1 id="expenses-title" className="dash-header__title">
            Expenses
          </h1>
          <p className="dash-header__subtitle">
            {expenses.length} recorded expense{' '}
            {expenses.length === 1 ? 'entry' : 'entries'}
            {hasActiveFilters ? ' matching your filters.' : ' across your hostel groups.'}
          </p>
        </div>
        <Button variant="primary" size="md" onClick={onAddExpense}>
          <PlusIcon size={16} />
          <span>Add Expense</span>
        </Button>
      </section>

      {error && (
        <Alert variant="error" title="Could not load expenses">
          <span className="dash-notice">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={onRetry}>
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
              onClick={onDismissBanner}
              aria-label="Dismiss notice"
            >
              <XIcon size={16} />
            </button>
          </span>
        </Alert>
      )}

      <section className="dash-panel" aria-label="Expense history filters">
        <div className="expense-filters-bar">
          <div className="hs-field expense-filter-field">
            <label className="hs-label" htmlFor="filter-expense-group">
              Group
            </label>
            <select
              id="filter-expense-group"
              className="hs-select"
              value={filters.groupId}
              onChange={(e) => onFilterChange({ groupId: e.target.value })}
            >
              <option value="">All groups</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </div>

          <div className="hs-field expense-filter-field">
            <label className="hs-label" htmlFor="filter-expense-start">
              From date
            </label>
            <input
              id="filter-expense-start"
              type="date"
              className="hs-input"
              value={filters.startDate}
              onChange={(e) => onFilterChange({ startDate: e.target.value })}
            />
          </div>

          <div className="hs-field expense-filter-field">
            <label className="hs-label" htmlFor="filter-expense-end">
              To date
            </label>
            <input
              id="filter-expense-end"
              type="date"
              className="hs-input"
              value={filters.endDate}
              onChange={(e) => onFilterChange({ endDate: e.target.value })}
            />
          </div>

          {hasActiveFilters && (
            <div className="expense-filter-actions">
              <Button variant="secondary" size="sm" onClick={onClearFilters}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="dash-panel" aria-label="Expense history">
        {loading ? (
          <div className="balances-empty">
            <p className="balances-empty__title">Loading expenses...</p>
            <p className="balances-empty__text">
              Fetching recorded expenses from the server.
            </p>
          </div>
        ) : expenses.length === 0 ? (
          <div className="balances-empty">
            <p className="balances-empty__title">
              {hasActiveFilters ? 'No matching expenses' : 'No expenses yet'}
            </p>
            <p className="balances-empty__text">
              {hasActiveFilters
                ? 'Try changing your group or date filters to see other expenses.'
                : 'Click "Add Expense" to log your first shared hostel bill.'}
            </p>
          </div>
        ) : (
          <div className="activity-table-wrap">
            <table className="activity-table">
              <thead>
                <tr>
                  <th scope="col">Expense</th>
                  <th scope="col">Group</th>
                  <th scope="col">Split Type</th>
                  <th scope="col">Date</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((item) => {
                  const isExpanded = expandedId === item.id;
                  const splitLabel =
                    SPLIT_TYPE_LABELS[item.splitType] || 'Equal Split';
                  const splitCount = item.splits?.length || 0;

                  return (
                    <Fragment key={item.id}>
                      <tr>
                        <td>
                          <p className="activity-title">{item.title}</p>
                          <p className="activity-meta">{item.paidBy}</p>
                        </td>
                        <td>
                          <span className="activity-group-badge">
                            {item.groupName}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`split-type-badge split-type-badge--${item.splitType}`}
                          >
                            {splitLabel}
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
                        <td>
                          <div className="expense-row-actions">
                            <button
                              type="button"
                              className="expense-action-btn"
                              aria-expanded={isExpanded}
                              aria-label={`${isExpanded ? 'Hide' : 'View'} shares for ${item.title}`}
                              onClick={() => toggleExpanded(item.id)}
                            >
                              <span>{splitCount} {splitCount === 1 ? 'share' : 'shares'}</span>
                              <span
                                className={`expense-chevron ${
                                  isExpanded ? 'expense-chevron--open' : ''
                                }`}
                              >
                                <ChevronDownIcon size={14} />
                              </span>
                            </button>
                            {item.canEdit && (
                              <button
                                type="button"
                                className="expense-action-btn expense-action-btn--primary"
                                aria-label={`Edit ${item.title}`}
                                onClick={() => onEditExpense(item)}
                              >
                                <EditIcon size={14} />
                                <span>Edit</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="expense-shares-row">
                          <td colSpan={6}>
                            <div className="expense-shares-panel">
                              <p className="expense-shares-panel__title">
                                Individual Member Shares ({splitLabel})
                              </p>
                              <ul className="expense-shares-grid">
                                {(item.splits || []).map((split) => (
                                  <li
                                    key={`${item.id}-${split.email}`}
                                    className="expense-share-chip"
                                  >
                                    <div>
                                      <p className="expense-share-chip__name">
                                        {split.name}
                                      </p>
                                      <p className="expense-share-chip__email">
                                        {split.email}
                                      </p>
                                    </div>
                                    <div className="expense-share-chip__right">
                                      <span className="expense-share-chip__amount">
                                        {formatCurrency(split.amount)}
                                      </span>
                                      {typeof split.percentage === 'number' && (
                                        <span className="expense-share-chip__pct">
                                          {split.percentage}%
                                        </span>
                                      )}
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
