import { useEffect, useMemo, useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import { SummaryCard } from '../components/SummaryCard.jsx';
import { CheckCircleIcon, PlusIcon, XIcon } from '../components/icons.jsx';
import { formatCurrency } from '../utils/formatters.js';

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
];

export function SettlementsPage({
  settlements = [],
  summary = null,
  groups = [],
  selectedGroupId = '',
  settlementPlan = null,
  planLoading = false,
  planError = '',
  prefillSettlement = null,
  onClearPrefill,
  onSelectGroup,
  onRetryPlan,
  currentUser = { fullName: '', email: '' },
  loading = false,
  error = '',
  onRetry,
  onCreateSettlement,
  onMarkAsSettled,
}) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [detailItem, setDetailItem] = useState(null);
  const [confirmItem, setConfirmItem] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createValues, setCreateValues] = useState({
    groupId: '',
    fromEmail: '',
    toEmail: '',
    amount: '',
    note: '',
    status: 'completed',
    method: 'UPI',
  });
  const [createError, setCreateError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    if (!prefillSettlement) return;
    setCreateError('');
    setCreateValues({
      groupId: prefillSettlement.groupId || groups[0]?.id || '',
      fromEmail: prefillSettlement.fromEmail || '',
      toEmail: prefillSettlement.toEmail || '',
      amount:
        prefillSettlement.amount !== undefined
          ? Number(prefillSettlement.amount).toFixed(2)
          : '',
      note: prefillSettlement.note || 'Settlement per optimized plan',
      status: 'completed',
      method: 'UPI',
    });
    setCreateOpen(true);
    onClearPrefill?.();
  }, [prefillSettlement, groups, onClearPrefill]);

  useEffect(() => {
    if (!detailItem && !confirmItem && !createOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (confirmItem) {
          setConfirmItem(null);
        } else if (createOpen) {
          setCreateOpen(false);
        } else {
          setDetailItem(null);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [detailItem, confirmItem, createOpen]);

  const stats = useMemo(() => {
    const pendingList = settlements.filter((item) => item.status === 'pending');
    const completedList = settlements.filter(
      (item) => item.status === 'completed'
    );
    const totalToSettle =
      summary?.totalToSettle ??
      pendingList.reduce((sum, item) => sum + item.amount, 0);

    return {
      pendingCount: summary?.pendingCount ?? pendingList.length,
      completedCount: summary?.completedCount ?? completedList.length,
      totalToSettle,
    };
  }, [settlements, summary]);

  const filteredSettlements = useMemo(() => {
    if (activeFilter === 'all') return settlements;
    return settlements.filter((item) => item.status === activeFilter);
  }, [settlements, activeFilter]);

  const getTabCount = (filterId) => {
    if (filterId === 'pending') return stats.pendingCount;
    if (filterId === 'completed') return stats.completedCount;
    return settlements.length;
  };

  const formatPartyLabel = (name, email) => {
    const userEmail = currentUser?.email?.toLowerCase();
    const isYou =
      (email && userEmail && email.toLowerCase() === userEmail) ||
      (name && currentUser?.fullName && name === currentUser.fullName);
    return {
      primary: isYou ? 'You' : name,
      sub: isYou ? currentUser.fullName : '',
      isYou,
    };
  };

  const selectedGroup = groups.find((g) => g.id === createValues.groupId);
  const groupMembers = selectedGroup?.members || [];

  const handleOpenCreate = () => {
    setCreateError('');
    setCreateValues({
      groupId: selectedGroupId || groups[0]?.id || '',
      fromEmail: '',
      toEmail: '',
      amount: '',
      note: '',
      status: 'completed',
      method: 'UPI',
    });
    setCreateOpen(true);
  };

  const handleOpenCreateFromPlan = (tx) => {
    setCreateError('');
    setCreateValues({
      groupId: settlementPlan?.group?.id || selectedGroupId || groups[0]?.id || '',
      fromEmail: tx.fromEmail,
      toEmail: tx.toEmail,
      amount: Number(tx.amount).toFixed(2),
      note: 'Settlement per optimized plan',
      status: 'completed',
      method: 'UPI',
    });
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    setCreateError('');

    const rawAmount = String(createValues.amount || '').trim();
    const numericAmount = Number(rawAmount);
    if (!createValues.groupId) {
      setCreateError('Please select a group.');
      return;
    }
    if (!createValues.fromEmail || !createValues.toEmail) {
      setCreateError('Please select both who owes and who receives.');
      return;
    }
    if (createValues.fromEmail === createValues.toEmail) {
      setCreateError('Payer and receiver cannot be the same person.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setCreateError('Settlement amount must be greater than zero.');
      return;
    }
    if (/^-?\d+\.\d{3,}$/.test(rawAmount)) {
      setCreateError('Settlement amount cannot have more than 2 decimal places.');
      return;
    }

    const fromMember = groupMembers.find(
      (m) => m.email === createValues.fromEmail
    );
    const toMember = groupMembers.find((m) => m.email === createValues.toEmail);
    const isCompleted = createValues.status === 'completed';

    setSubmitting(true);
    try {
      await onCreateSettlement({
        groupId: createValues.groupId,
        fromEmail: createValues.fromEmail,
        fromName: fromMember?.name || createValues.fromEmail,
        toEmail: createValues.toEmail,
        toName: toMember?.name || createValues.toEmail,
        amount: numericAmount,
        note: createValues.note.trim(),
        status: createValues.status,
        ...(isCompleted ? { method: createValues.method || 'UPI' } : {}),
      });
      setCreateOpen(false);
      setBanner({
        variant: 'success',
        title: isCompleted ? 'Settlement recorded' : 'Pending settlement created',
        message: `${fromMember?.name || createValues.fromEmail} → ${
          toMember?.name || createValues.toEmail
        } (${formatCurrency(numericAmount)}) ${
          isCompleted
            ? 'recorded as Completed. Balances updated.'
            : 'added as Pending.'
        }`,
      });
    } catch (err) {
      setCreateError(err.message || 'Could not create settlement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestSettle = (item) => {
    setDetailItem(null);
    setConfirmItem(item);
  };

  const handleConfirmSettle = async () => {
    if (!confirmItem || !onMarkAsSettled) return;

    const target = confirmItem;
    setSubmitting(true);
    try {
      await onMarkAsSettled(target.id);
      setBanner({
        variant: 'success',
        title: 'Settlement marked as completed',
        message: `${target.fromName} → ${target.toName} (${formatCurrency(
          target.amount
        )}) in ${target.groupName} has been moved to Completed.`,
      });
      setConfirmItem(null);
    } catch (err) {
      setBanner({
        variant: 'error',
        title: 'Could not mark settlement',
        message: err.message || 'Unable to update settlement right now.',
      });
      setConfirmItem(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="dash-header" aria-labelledby="settlements-title">
        <div>
          <h1 id="settlements-title" className="dash-header__title">
            Settlements
          </h1>
          <p className="dash-header__subtitle">
            Record transfers, inspect details, and mark payments as settled.
          </p>
        </div>
        {onCreateSettlement && (
          <Button
            variant="primary"
            size="md"
            onClick={handleOpenCreate}
            disabled={groups.length === 0}
          >
            <PlusIcon size={16} />
            <span>Create Settlement</span>
          </Button>
        )}
      </section>

      {error && (
        <Alert variant="error" title="Could not load settlements">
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

      {banner && (
        <Alert variant={banner.variant} title={banner.title}>
          <span className="dash-notice">
            <span>{banner.message}</span>
            <button
              type="button"
              className="dash-notice__close"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notice"
            >
              <XIcon size={16} />
            </button>
          </span>
        </Alert>
      )}

      <section className="summary-grid" aria-label="Settlement summary">
        <SummaryCard
          label="Pending Settlements"
          value={String(stats.pendingCount)}
          meta={
            stats.pendingCount === 0
              ? 'All settlements completed'
              : 'Awaiting payment confirmation'
          }
          tone={stats.pendingCount > 0 ? 'warning' : 'success'}
          icon="pending"
        />
        <SummaryCard
          label="Completed Settlements"
          value={String(stats.completedCount)}
          meta="Confirmed and settled"
          tone="success"
          icon="completed"
        />
        <SummaryCard
          label="Total Amount to Settle"
          value={formatCurrency(stats.totalToSettle)}
          meta="Combined value of pending transfers"
          tone="primary"
          icon="wallet"
        />
      </section>

      <section className="dash-panel" aria-labelledby="optimized-plan-heading">
        <div className="dash-panel__header">
          <div className="balances-toolbar" style={{ width: '100%' }}>
            <div>
              <h2 id="optimized-plan-heading" className="dash-panel__title">
                Optimized Settlement Plan
              </h2>
              <p className="dash-panel__subtitle">
                Greedy minimum-transfer plan calculated in integer paise
              </p>
            </div>

            {groups.length > 0 && (
              <select
                aria-label="Select group for settlement plan"
                className="hs-select group-plan-select"
                value={selectedGroupId}
                onChange={(e) => onSelectGroup?.(e.target.value)}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.membersCount} members)
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {planError && (
          <div style={{ padding: '0 var(--space-6) var(--space-4)' }}>
            <Alert variant="error" title="Could not load settlement plan">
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
              Create or join a group to generate an optimized settlement plan.
            </p>
          </div>
        ) : planLoading ? (
          <div className="balances-empty">
            <p className="balances-empty__title">Calculating optimal transfers...</p>
            <p className="balances-empty__text">
              Matching debtors with creditors to minimize transactions.
            </p>
          </div>
        ) : !settlementPlan || (settlementPlan.settlementPlan?.transactions || []).length === 0 ? (
          <div className="balances-empty">
            <p className="balances-empty__title">All settled up</p>
            <p className="balances-empty__text">
              {settlementPlan?.group?.name || 'This group'} has no pending transfers needed.
            </p>
          </div>
        ) : (
          <>
            <div className="plan-stats-strip">
              <span className="plan-stat-pill plan-stat-pill--accent">
                {settlementPlan.settlementPlan.transactionCount} optimized{' '}
                {settlementPlan.settlementPlan.transactionCount === 1
                  ? 'transfer'
                  : 'transfers'}
                {settlementPlan.settlementPlan.naiveTransactionCount >
                settlementPlan.settlementPlan.transactionCount
                  ? ` (saved ${
                      settlementPlan.settlementPlan.naiveTransactionCount -
                      settlementPlan.settlementPlan.transactionCount
                    })`
                  : ''}
              </span>
              <span className="plan-stat-pill">
                Total to settle:{' '}
                {formatCurrency(settlementPlan.settlementPlan.totalSettled || 0)}
              </span>
            </div>

            <ul
              className="plan-transfers-list"
              aria-label="Suggested settlement transfers"
            >
              {settlementPlan.settlementPlan.transactions.map((tx) => (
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
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleOpenCreateFromPlan(tx)}
                    >
                      Record Payment
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="dash-panel" aria-labelledby="settlement-list-heading">
        <div className="dash-panel__header">
          <div className="balances-toolbar" style={{ width: '100%' }}>
            <div>
              <h2 id="settlement-list-heading" className="dash-panel__title">
                Settlement List
              </h2>
              <p className="dash-panel__subtitle">
                Live settlement records saved in MongoDB
              </p>
            </div>

            <div
              className="filter-tabs"
              role="tablist"
              aria-label="Filter settlements"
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
            <p className="balances-empty__title">Loading settlements...</p>
            <p className="balances-empty__text">
              Fetching pending and completed transfers.
            </p>
          </div>
        ) : filteredSettlements.length === 0 ? (
          <div className="balances-empty">
            <p className="balances-empty__title">No settlements found</p>
            <p className="balances-empty__text">
              {settlements.length === 0
                ? 'Create a settlement record to start tracking repayments.'
                : activeFilter === 'pending'
                  ? 'Everything is settled up! Check Completed to review past payments.'
                  : 'No settlements match the selected filter yet.'}
            </p>
          </div>
        ) : (
          <div className="activity-table-wrap">
            <table className="activity-table settlement-table">
              <thead>
                <tr>
                  <th scope="col">Owes (From)</th>
                  <th scope="col">Receives (To)</th>
                  <th scope="col">Group</th>
                  <th scope="col" className="amount-col">
                    Amount
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col" className="actions-col">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredSettlements.map((item) => {
                  const from = formatPartyLabel(item.fromName, item.fromEmail);
                  const to = formatPartyLabel(item.toName, item.toEmail);
                  const isPending = item.status === 'pending';

                  return (
                    <tr key={item.id}>
                      <td>
                        <span
                          className={`settlement-party ${
                            from.isYou ? 'settlement-party--you' : ''
                          }`}
                        >
                          {from.primary}
                        </span>
                        {from.sub && (
                          <span className="settlement-party-sub">{from.sub}</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`settlement-party ${
                            to.isYou ? 'settlement-party--you' : ''
                          }`}
                        >
                          {to.primary}
                        </span>
                        {to.sub && (
                          <span className="settlement-party-sub">{to.sub}</span>
                        )}
                      </td>
                      <td>
                        <span className="activity-group-badge">
                          {item.groupName}
                        </span>
                      </td>
                      <td className="amount-col">
                        <span className="activity-amount">
                          {formatCurrency(item.amount)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`settlement-status settlement-status--${item.status}`}
                        >
                          {isPending ? 'Pending' : 'Completed'}
                        </span>
                      </td>
                      <td className="actions-col">
                        <div className="settlement-actions">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDetailItem(item)}
                          >
                            Details
                          </Button>
                          {isPending && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleRequestSettle(item)}
                            >
                              Mark as Settled
                            </Button>
                          )}
                        </div>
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
              {filteredSettlements.length}
            </strong>{' '}
            of{' '}
            <strong className="balances-footer__strong">
              {settlements.length}
            </strong>{' '}
            settlements
          </span>
          <span>
            Pending total:{' '}
            <strong className="balances-footer__strong">
              {formatCurrency(stats.totalToSettle)}
            </strong>
          </span>
        </footer>
      </section>

      {/* Create Settlement Modal */}
      {createOpen && (
        <div
          className="hs-modal-backdrop"
          onClick={() => !submitting && setCreateOpen(false)}
          role="presentation"
        >
          <div
            className="hs-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-settlement-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="hs-modal__header">
              <div>
                <h2 id="create-settlement-title" className="hs-modal__title">
                  Create Settlement
                </h2>
                <p className="hs-modal__subtitle">
                  Record a pending payment between group members
                </p>
              </div>
              <button
                type="button"
                className="hs-modal__close"
                onClick={() => setCreateOpen(false)}
                aria-label="Close create settlement dialog"
              >
                <XIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} noValidate>
              <div className="hs-modal__body">
                {createError && (
                  <Alert variant="error" title="Validation error">
                    {createError}
                  </Alert>
                )}

                <div className="hs-field">
                  <label className="hs-label" htmlFor="set-group">
                    Group
                  </label>
                  <select
                    id="set-group"
                    className="hs-select"
                    value={createValues.groupId}
                    onChange={(e) =>
                      setCreateValues({
                        ...createValues,
                        groupId: e.target.value,
                        fromEmail: '',
                        toEmail: '',
                      })
                    }
                  >
                    <option value="">Select a group...</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="hs-field">
                  <label className="hs-label" htmlFor="set-from">
                    Owes (Payer)
                  </label>
                  <select
                    id="set-from"
                    className="hs-select"
                    value={createValues.fromEmail}
                    onChange={(e) =>
                      setCreateValues((p) => ({ ...p, fromEmail: e.target.value }))
                    }
                    disabled={!selectedGroup}
                  >
                    <option value="">Select member who owes...</option>
                    {groupMembers.map((m) => (
                      <option key={m.email} value={m.email}>
                        {m.name} ({m.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="hs-field">
                  <label className="hs-label" htmlFor="set-to">
                    Receives (Payee)
                  </label>
                  <select
                    id="set-to"
                    className="hs-select"
                    value={createValues.toEmail}
                    onChange={(e) =>
                      setCreateValues((p) => ({ ...p, toEmail: e.target.value }))
                    }
                    disabled={!selectedGroup}
                  >
                    <option value="">Select member who receives...</option>
                    {groupMembers.map((m) => (
                      <option key={m.email} value={m.email}>
                        {m.name} ({m.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="hs-field">
                  <label className="hs-label" htmlFor="set-amount">
                    Amount
                  </label>
                  <div className="hs-input-wrapper">
                    <span className="hs-input-prefix" aria-hidden="true">
                      ₹
                    </span>
                    <input
                      id="set-amount"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      className="hs-input hs-input--with-prefix"
                      value={createValues.amount}
                      onChange={(e) =>
                        setCreateValues((p) => ({ ...p, amount: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="hs-field">
                  <span className="hs-label">Record As</span>
                  <div className="settlement-mode-row" role="radiogroup" aria-label="Settlement status">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={createValues.status === 'completed'}
                      className={`settlement-mode-btn ${
                        createValues.status === 'completed'
                          ? 'settlement-mode-btn--active'
                          : ''
                      }`}
                      onClick={() =>
                        setCreateValues((p) => ({ ...p, status: 'completed' }))
                      }
                    >
                      Completed (settle now)
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={createValues.status === 'pending'}
                      className={`settlement-mode-btn ${
                        createValues.status === 'pending'
                          ? 'settlement-mode-btn--active'
                          : ''
                      }`}
                      onClick={() =>
                        setCreateValues((p) => ({ ...p, status: 'pending' }))
                      }
                    >
                      Pending (confirm later)
                    </button>
                  </div>
                </div>

                {createValues.status === 'completed' && (
                  <div className="hs-field">
                    <label className="hs-label" htmlFor="set-method">
                      Payment Method
                    </label>
                    <select
                      id="set-method"
                      className="hs-select"
                      value={createValues.method}
                      onChange={(e) =>
                        setCreateValues((p) => ({ ...p, method: e.target.value }))
                      }
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                )}

                <div className="hs-field">
                  <label className="hs-label" htmlFor="set-note">
                    Note (optional)
                  </label>
                  <input
                    id="set-note"
                    type="text"
                    className="hs-input"
                    placeholder="e.g., Monthly Wi-Fi reimbursement"
                    value={createValues.note}
                    onChange={(e) =>
                      setCreateValues((p) => ({ ...p, note: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="hs-modal__footer">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setCreateOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : 'Save Settlement'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Settlement Details Modal */}
      {detailItem && (
        <div
          className="hs-modal-backdrop"
          onClick={() => setDetailItem(null)}
          role="presentation"
        >
          <div
            className="hs-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settlement-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="hs-modal__header">
              <div>
                <h2 id="settlement-detail-title" className="hs-modal__title">
                  Settlement Details
                </h2>
                <p className="hs-modal__subtitle">
                  {detailItem.groupName} &middot; ID {detailItem.id.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                className="hs-modal__close"
                onClick={() => setDetailItem(null)}
                aria-label="Close details dialog"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="hs-modal__body">
              <div className="settlement-detail-amount">
                <span className="settlement-detail-amount__label">Amount</span>
                <span className="settlement-detail-amount__value">
                  {formatCurrency(detailItem.amount)}
                </span>
              </div>

              <div className="settlement-transfer-box">
                <div className="settlement-transfer-box__party">
                  <span className="settlement-transfer-box__label">Owes</span>
                  <span className="settlement-transfer-box__name">
                    {detailItem.fromName}
                  </span>
                </div>
                <span
                  className="settlement-transfer-box__arrow"
                  aria-hidden="true"
                >
                  &rarr;
                </span>
                <div className="settlement-transfer-box__party">
                  <span className="settlement-transfer-box__label">Receives</span>
                  <span className="settlement-transfer-box__name">
                    {detailItem.toName}
                  </span>
                </div>
              </div>

              <div className="expense-summary-rows">
                <div className="expense-summary-row">
                  <span className="expense-summary-row__label">Status</span>
                  <span
                    className={`settlement-status settlement-status--${detailItem.status}`}
                  >
                    {detailItem.status === 'pending' ? 'Pending' : 'Completed'}
                  </span>
                </div>
                <div className="expense-summary-row">
                  <span className="expense-summary-row__label">Group</span>
                  <span className="expense-summary-row__value">
                    {detailItem.groupName}
                  </span>
                </div>
                <div className="expense-summary-row">
                  <span className="expense-summary-row__label">Created on</span>
                  <span className="expense-summary-row__value">
                    {detailItem.date}
                  </span>
                </div>
                {detailItem.settledDate && (
                  <div className="expense-summary-row">
                    <span className="expense-summary-row__label">
                      Settled on
                    </span>
                    <span className="expense-summary-row__value">
                      {detailItem.settledDate}
                    </span>
                  </div>
                )}
                <div className="expense-summary-row">
                  <span className="expense-summary-row__label">Method</span>
                  <span className="expense-summary-row__value">
                    {detailItem.method}
                  </span>
                </div>
              </div>

              {detailItem.note && (
                <p className="settlement-detail-note">{detailItem.note}</p>
              )}
            </div>

            <div className="hs-modal__footer">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setDetailItem(null)}
              >
                Close
              </Button>
              {detailItem.status === 'pending' && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => handleRequestSettle(detailItem)}
                >
                  Mark as Settled
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmItem && (
        <div
          className="hs-modal-backdrop"
          onClick={() => !submitting && setConfirmItem(null)}
          role="presentation"
        >
          <div
            className="hs-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-settlement-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="hs-modal__header">
              <div>
                <h2 id="confirm-settlement-title" className="hs-modal__title">
                  Confirm Settlement
                </h2>
                <p className="hs-modal__subtitle">
                  Mark this payment as completed in MongoDB
                </p>
              </div>
              <button
                type="button"
                className="hs-modal__close"
                onClick={() => setConfirmItem(null)}
                aria-label="Close confirmation dialog"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="hs-modal__body">
              <div className="settlement-transfer-box">
                <div className="settlement-transfer-box__party">
                  <span className="settlement-transfer-box__label">Owes</span>
                  <span className="settlement-transfer-box__name">
                    {confirmItem.fromName}
                  </span>
                </div>
                <span
                  className="settlement-transfer-box__arrow"
                  aria-hidden="true"
                >
                  &rarr;
                </span>
                <div className="settlement-transfer-box__party">
                  <span className="settlement-transfer-box__label">Receives</span>
                  <span className="settlement-transfer-box__name">
                    {confirmItem.toName}
                  </span>
                </div>
              </div>

              <Alert variant="warning" title="Confirm payment received/sent">
                Are you sure you want to mark{' '}
                <strong>{formatCurrency(confirmItem.amount)}</strong> for{' '}
                <strong>{confirmItem.groupName}</strong> as settled?
              </Alert>
            </div>

            <div className="hs-modal__footer">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setConfirmItem(null)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={handleConfirmSettle}
                disabled={submitting}
              >
                <CheckCircleIcon size={16} />
                <span>
                  {submitting ? 'Updating...' : 'Confirm & Mark Settled'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
