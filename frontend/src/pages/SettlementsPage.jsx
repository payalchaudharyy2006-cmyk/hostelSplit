import { useEffect, useMemo, useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import { SummaryCard } from '../components/SummaryCard.jsx';
import { CheckCircleIcon, XIcon } from '../components/icons.jsx';
import {
  formatCurrency,
  MOCK_SETTLEMENTS,
} from '../data/mockDashboardData.js';

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
];

export function SettlementsPage({
  settlements = MOCK_SETTLEMENTS,
  currentUserName = 'Aarav Sharma',
  onMarkAsSettled,
}) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [detailItem, setDetailItem] = useState(null);
  const [confirmItem, setConfirmItem] = useState(null);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    if (!detailItem && !confirmItem) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (confirmItem) {
          setConfirmItem(null);
        } else {
          setDetailItem(null);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [detailItem, confirmItem]);

  const stats = useMemo(() => {
    const pendingList = settlements.filter((item) => item.status === 'pending');
    const completedList = settlements.filter(
      (item) => item.status === 'completed'
    );
    const totalToSettle = pendingList.reduce(
      (sum, item) => sum + item.amount,
      0
    );

    return {
      pendingCount: pendingList.length,
      completedCount: completedList.length,
      totalToSettle,
    };
  }, [settlements]);

  const filteredSettlements = useMemo(() => {
    if (activeFilter === 'all') return settlements;
    return settlements.filter((item) => item.status === activeFilter);
  }, [settlements, activeFilter]);

  const getTabCount = (filterId) => {
    if (filterId === 'pending') return stats.pendingCount;
    if (filterId === 'completed') return stats.completedCount;
    return settlements.length;
  };

  const formatPartyLabel = (name) => {
    const isYou = name === currentUserName || name === 'Aarav Sharma';
    return {
      primary: isYou ? 'You' : name,
      sub: isYou ? currentUserName : '',
      isYou,
    };
  };

  const handleRequestSettle = (item) => {
    setDetailItem(null);
    setConfirmItem(item);
  };

  const handleConfirmSettle = () => {
    if (!confirmItem) return;

    const target = confirmItem;
    if (onMarkAsSettled) {
      onMarkAsSettled(target.id);
    }

    setBanner({
      variant: 'success',
      title: 'Settlement marked as completed',
      message: `${target.fromName} → ${target.toName} (${formatCurrency(
        target.amount
      )}) in ${target.groupName} has been moved to Completed.`,
    });
    setConfirmItem(null);
  };

  return (
    <>
      <section className="dash-header" aria-labelledby="settlements-title">
        <div>
          <h1 id="settlements-title" className="dash-header__title">
            Settlements
          </h1>
          <p className="dash-header__subtitle">
            Review pending transfers, inspect details, and mark payments as settled.
          </p>
        </div>
      </section>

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

      <section className="dash-panel" aria-labelledby="settlement-list-heading">
        <div className="dash-panel__header">
          <div className="balances-toolbar" style={{ width: '100%' }}>
            <div>
              <h2 id="settlement-list-heading" className="dash-panel__title">
                Settlement List
              </h2>
              <p className="dash-panel__subtitle">
                Sample settlement records using local state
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

        {filteredSettlements.length === 0 ? (
          <div className="balances-empty">
            <p className="balances-empty__title">No settlements found</p>
            <p className="balances-empty__text">
              {activeFilter === 'pending'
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
                  const from = formatPartyLabel(item.fromName);
                  const to = formatPartyLabel(item.toName);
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
          onClick={() => setConfirmItem(null)}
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
                  Move this payment to Completed in your local preview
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
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={handleConfirmSettle}
              >
                <CheckCircleIcon size={16} />
                <span>Confirm &amp; Mark Settled</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
