import { useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import { TextInput } from '../components/TextInput.jsx';
import { AlertCircleIcon, ArrowLeftIcon } from '../components/icons.jsx';
import {
  formatCurrency,
  formatDisplayDate,
  getInitials,
} from '../data/mockDashboardData.js';
import {
  calculateEqualShares,
  hasErrors,
  toPaise,
  validateExpenseForm,
} from '../utils/validation.js';

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AddExpensePage({
  groups,
  currentUser,
  onSaveExpense,
  onCancel,
}) {
  const [values, setValues] = useState({
    description: '',
    amount: '',
    groupId: '',
    paidBy: '',
    date: getTodayIsoDate(),
    splitType: 'equal',
  });
  const [customShares, setCustomShares] = useState({});
  const [errors, setErrors] = useState({});
  const [submitBanner, setSubmitBanner] = useState(null);

  const selectedGroup = groups.find((group) => group.id === values.groupId);
  const members = selectedGroup?.members || [];
  const selectedPayer = members.find((member) => member.id === values.paidBy);

  const totalPaise = toPaise(values.amount);
  const equalShares = calculateEqualShares(values.amount, members);

  const customAllocatedPaise = members.reduce((sum, member) => {
    const raw = customShares[member.id];
    const num = Number(raw);
    if (raw === '' || raw === undefined || !Number.isFinite(num) || num < 0) {
      return sum;
    }
    return sum + Math.round(num * 100);
  }, 0);

  const diffPaise = totalPaise - customAllocatedPaise;
  const hasValidAmount = Number(values.amount) > 0 && Number.isFinite(Number(values.amount));
  const customMatched = hasValidAmount && members.length > 0 && diffPaise === 0;

  const handleFieldChange = (event) => {
    const { name, value } = event.target;
    setSubmitBanner(null);

    if (name === 'groupId') {
      setValues((prev) => ({
        ...prev,
        groupId: value,
        paidBy: '',
      }));
      setCustomShares({});
      setErrors((prev) => ({
        ...prev,
        groupId: '',
        paidBy: '',
        split: '',
      }));
      return;
    }

    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name] || (name === 'amount' && errors.split)) {
      setErrors((prev) => ({
        ...prev,
        [name]: '',
        ...(name === 'amount' ? { split: '' } : {}),
      }));
    }
  };

  const handleSplitTypeChange = (nextType) => {
    setValues((prev) => ({ ...prev, splitType: nextType }));
    setErrors((prev) => ({ ...prev, split: '' }));
    setSubmitBanner(null);
  };

  const handleCustomShareChange = (memberId, value) => {
    setCustomShares((prev) => ({ ...prev, [memberId]: value }));
    setSubmitBanner(null);
    if (errors.split) {
      setErrors((prev) => ({ ...prev, split: '' }));
    }
  };

  const handleAutoFillEqual = () => {
    if (!hasValidAmount || members.length === 0) return;
    const shares = calculateEqualShares(values.amount, members);
    const nextMap = {};
    shares.forEach(({ member, amount }) => {
      nextMap[member.id] = amount.toFixed(2);
    });
    setCustomShares(nextMap);
    setErrors((prev) => ({ ...prev, split: '' }));
    setSubmitBanner(null);
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const validationErrors = validateExpenseForm(values, members, customShares);
    setErrors(validationErrors);

    if (hasErrors(validationErrors)) {
      setSubmitBanner({
        variant: 'error',
        title: 'Unable to save expense yet',
        message: 'Please fix the highlighted fields below and try again.',
      });
      return;
    }

    const totalAmount = Number(values.amount);
    const splitBreakdown =
      values.splitType === 'equal'
        ? equalShares.map(({ member, amount }) => ({
            memberId: member.id,
            name: member.name,
            amount,
          }))
        : members.map((member) => ({
            memberId: member.id,
            name: member.name,
            amount: Number(customShares[member.id] || 0),
          }));

    const isPaidByCurrentUser =
      selectedPayer?.name === currentUser.fullName ||
      selectedPayer?.email?.toLowerCase() === currentUser.email?.toLowerCase();

    const currentUserShare = splitBreakdown.find(
      (entry) =>
        entry.name === currentUser.fullName ||
        members.find((m) => m.id === entry.memberId)?.email?.toLowerCase() ===
          currentUser.email?.toLowerCase()
    );

    let shareLabel = `${splitBreakdown.length} members split`;
    let shareTone = 'owed';

    if (isPaidByCurrentUser) {
      const othersOwe = Math.max(0, totalAmount - (currentUserShare?.amount || 0));
      shareLabel =
        othersOwe > 0
          ? `You get ${formatCurrency(othersOwe)}`
          : 'Paid for yourself';
      shareTone = 'owed';
    } else if (currentUserShare && currentUserShare.amount > 0) {
      shareLabel = `You owe ${formatCurrency(currentUserShare.amount)}`;
      shareTone = 'owe';
    } else {
      shareLabel = 'Not included';
      shareTone = 'owed';
    }

    const newExpense = {
      id: `exp-${Date.now()}`,
      title: values.description.trim(),
      paidBy: isPaidByCurrentUser
        ? 'Paid by you'
        : `Paid by ${selectedPayer?.name || 'Member'}`,
      groupId: selectedGroup.id,
      groupName: selectedGroup.name,
      date: formatDisplayDate(values.date),
      rawAmount: totalAmount,
      amount: formatCurrency(totalAmount),
      splitType: values.splitType,
      splits: splitBreakdown,
      shareLabel,
      shareTone,
    };

    onSaveExpense(newExpense);
  };

  let customStatusClass = 'neutral';
  let customStatusText = 'Enter a total amount above';
  if (hasValidAmount && members.length > 0) {
    if (diffPaise === 0) {
      customStatusClass = 'matched';
      customStatusText = 'Matches total amount';
    } else if (diffPaise > 0) {
      customStatusClass = 'mismatch';
      customStatusText = `₹${(diffPaise / 100).toFixed(2)} remaining`;
    } else {
      customStatusClass = 'mismatch';
      customStatusText = `₹${(Math.abs(diffPaise) / 100).toFixed(2)} over total`;
    }
  }

  return (
    <>
      <section className="dash-header" aria-labelledby="add-expense-title">
        <div>
          <button
            type="button"
            className="groups-page-back"
            onClick={onCancel}
          >
            <ArrowLeftIcon size={16} />
            <span>Back</span>
          </button>
          <h1 id="add-expense-title" className="dash-header__title">
            Add Expense
          </h1>
          <p className="dash-header__subtitle">
            Log a shared hostel bill and split it equally or with custom shares.
          </p>
        </div>
      </section>

      {submitBanner && (
        <Alert variant={submitBanner.variant} title={submitBanner.title}>
          {submitBanner.message}
        </Alert>
      )}

      <form className="create-group-layout" onSubmit={handleSubmit} noValidate>
        <div className="create-group-stack">
          {/* Expense Details */}
          <section className="form-section-card" aria-labelledby="expense-details-heading">
            <div className="form-section-card__header">
              <div>
                <h2 id="expense-details-heading" className="form-section-card__title">
                  Expense Details
                </h2>
                <p className="form-section-card__subtitle">
                  Enter what was paid, how much, which group, and who paid.
                </p>
              </div>
            </div>

            <div className="expense-form-grid">
              <div className="expense-form-span-2">
                <TextInput
                  id="expenseDescription"
                  name="description"
                  label="Expense Description"
                  type="text"
                  value={values.description}
                  onChange={handleFieldChange}
                  placeholder="e.g., Monthly Wi-Fi Bill, Dinner, Water Cans"
                  error={errors.description}
                  required
                />
              </div>

              <div className="hs-field">
                <label className="hs-label" htmlFor="expenseAmount">
                  Total Amount
                </label>
                <div className="hs-input-wrapper">
                  <span className="hs-input-prefix" aria-hidden="true">
                    ₹
                  </span>
                  <input
                    id="expenseAmount"
                    name="amount"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={values.amount}
                    onChange={handleFieldChange}
                    placeholder="0.00"
                    aria-invalid={Boolean(errors.amount)}
                    className={`hs-input hs-input--with-prefix ${
                      errors.amount ? 'hs-input--error' : ''
                    }`}
                  />
                </div>
                {errors.amount && (
                  <p className="hs-field-error" role="alert">
                    <AlertCircleIcon size={14} />
                    <span>{errors.amount}</span>
                  </p>
                )}
              </div>

              <TextInput
                id="expenseDate"
                name="date"
                label="Expense Date"
                type="date"
                value={values.date}
                onChange={handleFieldChange}
                error={errors.date}
                required
              />

              <div className="hs-field">
                <label className="hs-label" htmlFor="expenseGroup">
                  Select Group
                </label>
                <select
                  id="expenseGroup"
                  name="groupId"
                  value={values.groupId}
                  onChange={handleFieldChange}
                  aria-invalid={Boolean(errors.groupId)}
                  className={`hs-select ${errors.groupId ? 'hs-input--error' : ''}`}
                >
                  <option value="">Choose a group...</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name} ({group.members?.length ?? group.membersCount} members)
                    </option>
                  ))}
                </select>
                {errors.groupId && (
                  <p className="hs-field-error" role="alert">
                    <AlertCircleIcon size={14} />
                    <span>{errors.groupId}</span>
                  </p>
                )}
              </div>

              <div className="hs-field">
                <label className="hs-label" htmlFor="expensePaidBy">
                  Paid By
                </label>
                <select
                  id="expensePaidBy"
                  name="paidBy"
                  value={values.paidBy}
                  onChange={handleFieldChange}
                  disabled={!selectedGroup}
                  aria-invalid={Boolean(errors.paidBy)}
                  className={`hs-select ${errors.paidBy ? 'hs-input--error' : ''}`}
                >
                  <option value="">
                    {selectedGroup ? 'Select member who paid...' : 'Select a group first'}
                  </option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
                {errors.paidBy && (
                  <p className="hs-field-error" role="alert">
                    <AlertCircleIcon size={14} />
                    <span>{errors.paidBy}</span>
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Split Method & Member Breakdown */}
          <section className="form-section-card" aria-labelledby="split-section-heading">
            <div className="form-section-card__header">
              <div>
                <h2 id="split-section-heading" className="form-section-card__title">
                  Split Between Members
                </h2>
                <p className="form-section-card__subtitle">
                  Choose equal splitting or enter custom amounts per member.
                </p>
              </div>
              {values.splitType === 'custom' && selectedGroup && hasValidAmount && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleAutoFillEqual}
                >
                  Auto-fill equal
                </Button>
              )}
            </div>

            <div
              className="split-type-grid"
              role="radiogroup"
              aria-label="Split type"
            >
              <button
                type="button"
                role="radio"
                aria-checked={values.splitType === 'equal'}
                className={`split-type-option ${
                  values.splitType === 'equal' ? 'split-type-option--active' : ''
                }`}
                onClick={() => handleSplitTypeChange('equal')}
              >
                <span className="split-type-option__title">Split Equally</span>
                <span className="split-type-option__desc">
                  Divide total amount evenly across all group members.
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={values.splitType === 'custom'}
                className={`split-type-option ${
                  values.splitType === 'custom' ? 'split-type-option--active' : ''
                }`}
                onClick={() => handleSplitTypeChange('custom')}
              >
                <span className="split-type-option__title">Custom Split</span>
                <span className="split-type-option__desc">
                  Enter an exact amount for each individual member.
                </span>
              </button>
            </div>

            {!selectedGroup ? (
              <div className="members-empty">
                <p className="members-empty__title">No group selected yet</p>
                <p className="members-empty__text">
                  Select a group above to load its members and calculate shares.
                </p>
              </div>
            ) : (
              <>
                <ul className="split-members-list" aria-label="Member share breakdown">
                  {members.map((member, index) => {
                    const equalEntry = equalShares[index];
                    const isPayer = values.paidBy === member.id;

                    return (
                      <li key={member.id} className="split-member-row">
                        <div className="member-item__left">
                          <span className="member-item__avatar" aria-hidden="true">
                            {getInitials(member.name)}
                          </span>
                          <div className="member-item__info">
                            <p className="member-item__name">
                              {member.name}
                              {isPayer && (
                                <span className="split-payer-tag">Payer</span>
                              )}
                            </p>
                            <p className="member-item__email">{member.email}</p>
                          </div>
                        </div>

                        {values.splitType === 'equal' ? (
                          <span className="split-member-row__share">
                            {hasValidAmount
                              ? formatCurrency(equalEntry?.amount || 0)
                              : '₹0.00'}
                          </span>
                        ) : (
                          <div className="split-member-row__input-wrap">
                            <span className="hs-input-prefix" aria-hidden="true">
                              ₹
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              aria-label={`Custom share for ${member.name}`}
                              placeholder="0.00"
                              value={customShares[member.id] ?? ''}
                              onChange={(event) =>
                                handleCustomShareChange(
                                  member.id,
                                  event.target.value
                                )
                              }
                              className={`hs-input split-member-row__input ${
                                errors.split ? 'hs-input--error' : ''
                              }`}
                            />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                <div
                  className={`split-summary-bar ${
                    values.splitType === 'custom' && hasValidAmount
                      ? customMatched
                        ? 'split-summary-bar--matched'
                        : 'split-summary-bar--mismatch'
                      : ''
                  }`}
                >
                  <div className="split-summary-bar__totals">
                    <span className="split-summary-bar__label">
                      {values.splitType === 'equal'
                        ? 'Total divided equally'
                        : 'Total of individual shares'}
                    </span>
                    <span className="split-summary-bar__value">
                      {values.splitType === 'equal'
                        ? `${formatCurrency(hasValidAmount ? Number(values.amount) : 0)} (${members.length} ${members.length === 1 ? 'member' : 'members'})`
                        : `${formatCurrency(customAllocatedPaise / 100)} of ${formatCurrency(hasValidAmount ? Number(values.amount) : 0)}`}
                    </span>
                  </div>

                  <span
                    className={`split-summary-bar__status split-summary-bar__status--${
                      values.splitType === 'equal'
                        ? hasValidAmount
                          ? 'matched'
                          : 'neutral'
                        : customStatusClass
                    }`}
                  >
                    {values.splitType === 'equal'
                      ? hasValidAmount
                        ? 'Balanced equally'
                        : 'Enter amount'
                      : customStatusText}
                  </span>
                </div>
              </>
            )}

            {errors.split && (
              <p
                className="hs-field-error"
                role="alert"
                style={{ marginTop: 'var(--space-3)' }}
              >
                <AlertCircleIcon size={14} />
                <span>{errors.split}</span>
              </p>
            )}
          </section>

          <div className="form-actions-bar">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md">
              Save Expense
            </Button>
          </div>
        </div>

        {/* Summary Card */}
        <aside className="form-section-card group-preview" aria-label="Expense summary">
          <div className="form-section-card__header">
            <div>
              <h2 className="form-section-card__title">Expense Summary</h2>
              <p className="form-section-card__subtitle">
                Review details before saving
              </p>
            </div>
          </div>

          <div className="expense-summary-rows">
            <div className="expense-summary-row">
              <span className="expense-summary-row__label">Description</span>
              <span className="expense-summary-row__value">
                {values.description.trim() || '—'}
              </span>
            </div>
            <div className="expense-summary-row">
              <span className="expense-summary-row__label">Group</span>
              <span className="expense-summary-row__value">
                {selectedGroup?.name || '—'}
              </span>
            </div>
            <div className="expense-summary-row">
              <span className="expense-summary-row__label">Paid by</span>
              <span className="expense-summary-row__value">
                {selectedPayer?.name || '—'}
              </span>
            </div>
            <div className="expense-summary-row">
              <span className="expense-summary-row__label">Date</span>
              <span className="expense-summary-row__value">
                {formatDisplayDate(values.date) || '—'}
              </span>
            </div>
            <div className="expense-summary-row">
              <span className="expense-summary-row__label">Split type</span>
              <span className="expense-summary-row__value">
                {values.splitType === 'equal' ? 'Split Equally' : 'Custom Split'}
              </span>
            </div>
          </div>

          <div className="expense-summary-total">
            <span className="expense-summary-total__label">Total</span>
            <span className="expense-summary-total__value">
              {hasValidAmount ? formatCurrency(Number(values.amount)) : '₹0'}
            </span>
          </div>

          <div className="group-preview__tip">
            Expenses are stored in local browser state for this UI preview.
            Backend saving will be added in a later phase.
          </div>
        </aside>
      </form>
    </>
  );
}
