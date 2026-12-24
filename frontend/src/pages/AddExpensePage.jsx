import { useMemo, useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import { TextInput } from '../components/TextInput.jsx';
import { AlertCircleIcon, ArrowLeftIcon } from '../components/icons.jsx';
import {
  formatCurrency,
  formatDisplayDate,
  getInitials,
} from '../utils/formatters.js';
import {
  PERCENT_SCALE,
  PERCENT_TOTAL_SCALED,
  calculateEqualPercentages,
  calculateEqualShares,
  calculatePercentageShares,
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

function buildInitialMemberPool(group, editingExpense) {
  const pool = [];
  const seenEmails = new Set();

  for (const member of group?.members || []) {
    const email = (member.email || '').trim().toLowerCase();
    pool.push({ ...member, email, isFormer: false });
    seenEmails.add(email);
  }

  if (editingExpense) {
    const historical = [
      editingExpense.paidByDetails,
      ...(editingExpense.splits || []),
    ].filter(Boolean);

    for (const item of historical) {
      const email = (item.email || '').trim().toLowerCase();
      if (!email || seenEmails.has(email)) continue;
      pool.push({
        id: String(item.memberId),
        name: item.name,
        email,
        isFormer: true,
      });
      seenEmails.add(email);
    }
  }

  return pool;
}

function getInitialFormState(editingExpense, groups) {
  if (!editingExpense) {
    return {
      values: {
        description: '',
        amount: '',
        groupId: '',
        paidBy: '',
        date: getTodayIsoDate(),
        splitType: 'equal',
      },
      selectedMemberIds: [],
      customShares: {},
      percentages: {},
    };
  }

  const group = groups.find((g) => g.id === editingExpense.groupId);
  const memberPool = buildInitialMemberPool(group, editingExpense);
  const byEmail = new Map(memberPool.map((m) => [m.email, m]));

  const payerEmail = (editingExpense.paidByDetails?.email || '').trim().toLowerCase();
  const resolvedPayer = byEmail.get(payerEmail);

  const selectedMemberIds = [];
  const customShares = {};
  const percentages = {};

  for (const split of editingExpense.splits || []) {
    const email = (split.email || '').trim().toLowerCase();
    const member = byEmail.get(email);
    const id = member ? member.id : String(split.memberId);
    selectedMemberIds.push(id);
    customShares[id] = Number(split.amount || 0).toFixed(2);
    if (typeof split.percentage === 'number' && Number.isFinite(split.percentage)) {
      percentages[id] = String(split.percentage);
    }
  }

  return {
    values: {
      description: editingExpense.description || editingExpense.title || '',
      amount: String(editingExpense.rawAmount ?? ''),
      groupId: editingExpense.groupId || '',
      paidBy: resolvedPayer?.id || editingExpense.paidByDetails?.memberId || '',
      date: editingExpense.isoDate || getTodayIsoDate(),
      splitType: editingExpense.splitType || 'equal',
    },
    selectedMemberIds,
    customShares,
    percentages,
  };
}

export function AddExpensePage({
  groups,
  editingExpense = null,
  onSaveExpense,
  onCancel,
}) {
  const isEditing = Boolean(editingExpense);
  const initialState = useMemo(
    () => getInitialFormState(editingExpense, groups),
    [editingExpense, groups]
  );

  const [values, setValues] = useState(initialState.values);
  const [selectedMemberIds, setSelectedMemberIds] = useState(
    initialState.selectedMemberIds
  );
  const [customShares, setCustomShares] = useState(initialState.customShares);
  const [percentages, setPercentages] = useState(initialState.percentages);
  const [errors, setErrors] = useState({});
  const [submitBanner, setSubmitBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedGroup = groups.find((group) => group.id === values.groupId);
  const members = useMemo(
    () => buildInitialMemberPool(selectedGroup, isEditing ? editingExpense : null),
    [selectedGroup, isEditing, editingExpense]
  );
  const selectedPayer = members.find((member) => member.id === values.paidBy);
  const selectedSet = new Set(selectedMemberIds);
  const participatingMembers = members.filter((member) =>
    selectedSet.has(member.id)
  );

  const totalPaise = toPaise(values.amount);
  const hasValidAmount =
    Number(values.amount) > 0 &&
    Number.isFinite(Number(values.amount)) &&
    totalPaise > 0;

  const equalShares = calculateEqualShares(values.amount, participatingMembers);
  const equalShareMap = new Map(
    equalShares.map((entry) => [entry.member.id, entry])
  );

  const percentageEntries = participatingMembers.map((member) => ({
    member,
    percentage: percentages[member.id],
  }));
  const percentageShares = calculatePercentageShares(
    values.amount,
    percentageEntries
  );
  const percentageShareMap = new Map(
    percentageShares.map((entry) => [entry.member.id, entry])
  );

  const percentageScaledTotal = participatingMembers.reduce((sum, member) => {
    const raw = percentages[member.id];
    const num = Number(raw);
    if (raw === '' || raw === undefined || !Number.isFinite(num) || num < 0) {
      return sum;
    }
    return sum + Math.round(num * PERCENT_SCALE);
  }, 0);
  const pctDiffScaled = PERCENT_TOTAL_SCALED - percentageScaledTotal;
  const pctMatched =
    participatingMembers.length > 0 && pctDiffScaled === 0;

  const customAllocatedPaise = participatingMembers.reduce((sum, member) => {
    const raw = customShares[member.id];
    const num = Number(raw);
    if (raw === '' || raw === undefined || !Number.isFinite(num) || num < 0) {
      return sum;
    }
    return sum + Math.round(num * 100);
  }, 0);
  const diffPaise = totalPaise - customAllocatedPaise;
  const customMatched =
    hasValidAmount && participatingMembers.length > 0 && diffPaise === 0;

  const handleFieldChange = (event) => {
    const { name, value } = event.target;
    setSubmitBanner(null);

    if (name === 'groupId' && !isEditing) {
      const nextGroup = groups.find((group) => group.id === value);
      setValues((prev) => ({
        ...prev,
        groupId: value,
        paidBy: '',
      }));
      setSelectedMemberIds(
        nextGroup ? (nextGroup.members || []).map((member) => member.id) : []
      );
      setCustomShares({});
      setPercentages({});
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

  const handlePercentageChange = (memberId, value) => {
    setPercentages((prev) => ({ ...prev, [memberId]: value }));
    setSubmitBanner(null);
    if (errors.split) {
      setErrors((prev) => ({ ...prev, split: '' }));
    }
  };

  const handleToggleMember = (memberId) => {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
    setSubmitBanner(null);
    if (errors.split) {
      setErrors((prev) => ({ ...prev, split: '' }));
    }
  };

  const handleSelectAllMembers = () => {
    setSelectedMemberIds(members.map((member) => member.id));
    setSubmitBanner(null);
    if (errors.split) {
      setErrors((prev) => ({ ...prev, split: '' }));
    }
  };

  const handleAutoFillEqual = () => {
    if (!hasValidAmount || participatingMembers.length === 0) return;
    const shares = calculateEqualShares(values.amount, participatingMembers);
    const nextMap = {};
    shares.forEach(({ member, amount }) => {
      nextMap[member.id] = amount.toFixed(2);
    });
    setCustomShares(nextMap);
    setErrors((prev) => ({ ...prev, split: '' }));
    setSubmitBanner(null);
  };

  const handleAutoFillEqualPercentages = () => {
    if (participatingMembers.length === 0) return;
    const dist = calculateEqualPercentages(participatingMembers);
    const nextMap = {};
    dist.forEach(({ member, percentage }) => {
      nextMap[member.id] = String(percentage);
    });
    setPercentages(nextMap);
    setErrors((prev) => ({ ...prev, split: '' }));
    setSubmitBanner(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationErrors = validateExpenseForm(
      values,
      members,
      customShares,
      participatingMembers.map((member) => member.id),
      percentages
    );
    setErrors(validationErrors);

    if (hasErrors(validationErrors)) {
      setSubmitBanner({
        variant: 'error',
        title: isEditing ? 'Unable to update expense yet' : 'Unable to save expense yet',
        message: 'Please fix the highlighted fields below and try again.',
      });
      return;
    }

    const payload = {
      description: values.description.trim(),
      amount: Number(values.amount),
      ...(!isEditing ? { groupId: values.groupId } : {}),
      paidBy: values.paidBy,
      date: values.date,
      splitType: values.splitType,
      ...(values.splitType === 'equal'
        ? {
            participantIds: participatingMembers.map((member) => member.id),
          }
        : values.splitType === 'percentage'
          ? {
              splits: participatingMembers.map((member) => ({
                memberId: member.id,
                email: member.email,
                percentage: Number(percentages[member.id] || 0),
              })),
            }
          : {
              splits: participatingMembers.map((member) => ({
                memberId: member.id,
                email: member.email,
                amount: Number(customShares[member.id] || 0),
              })),
            }),
    };

    setSubmitting(true);
    setSubmitBanner(null);
    try {
      await onSaveExpense(payload, editingExpense);
    } catch (error) {
      setSubmitBanner({
        variant: 'error',
        title: isEditing ? 'Could not update expense' : 'Could not save expense',
        message: error.message || 'Unable to save expense right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  let splitStatusClass = 'neutral';
  let splitStatusText = 'Enter amount';
  if (participatingMembers.length === 0 && (selectedGroup || isEditing)) {
    splitStatusClass = 'neutral';
    splitStatusText = 'Select members';
  } else if (values.splitType === 'equal') {
    if (hasValidAmount) {
      splitStatusClass = 'matched';
      splitStatusText = 'Balanced equally';
    }
  } else if (values.splitType === 'percentage') {
    if (pctDiffScaled === 0) {
      splitStatusClass = 'matched';
      splitStatusText = 'Totals 100%';
    } else if (pctDiffScaled > 0) {
      const remaining = Number((pctDiffScaled / PERCENT_SCALE).toFixed(4));
      splitStatusClass = 'mismatch';
      splitStatusText = `${remaining}% remaining`;
    } else {
      const over = Number((Math.abs(pctDiffScaled) / PERCENT_SCALE).toFixed(4));
      splitStatusClass = 'mismatch';
      splitStatusText = `${over}% over 100%`;
    }
  } else {
    splitStatusText = 'Enter a total amount above';
    if (hasValidAmount && participatingMembers.length > 0) {
      if (diffPaise === 0) {
        splitStatusClass = 'matched';
        splitStatusText = 'Matches total amount';
      } else if (diffPaise > 0) {
        splitStatusClass = 'mismatch';
        splitStatusText = `₹${(diffPaise / 100).toFixed(2)} remaining`;
      } else {
        splitStatusClass = 'mismatch';
        splitStatusText = `₹${(Math.abs(diffPaise) / 100).toFixed(2)} over total`;
      }
    }
  }

  const splitTypeLabel =
    values.splitType === 'equal'
      ? 'Split Equally'
      : values.splitType === 'percentage'
        ? 'Percentage Split'
        : 'Exact Amount';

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
            {isEditing ? 'Edit Expense' : 'Add Expense'}
          </h1>
          <p className="dash-header__subtitle">
            {isEditing
              ? 'Update details or split rules. Shares and group balances recalculate automatically.'
              : 'Log a shared hostel bill and split equally, by exact amount, or by percentage.'}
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
                  disabled={isEditing}
                  aria-invalid={Boolean(errors.groupId)}
                  className={`hs-select ${errors.groupId ? 'hs-input--error' : ''}`}
                >
                  <option value="">Choose a group...</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name} ({group.members?.length ?? group.membersCount} members)
                    </option>
                  ))}
                  {isEditing && !selectedGroup && editingExpense?.groupName && (
                    <option value={editingExpense.groupId}>
                      {editingExpense.groupName}
                    </option>
                  )}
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
                  disabled={!selectedGroup && !isEditing}
                  aria-invalid={Boolean(errors.paidBy)}
                  className={`hs-select ${errors.paidBy ? 'hs-input--error' : ''}`}
                >
                  <option value="">
                    {selectedGroup || isEditing
                      ? 'Select member who paid...'
                      : 'Select a group first'}
                  </option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                      {member.isFormer ? ' (former member)' : ''}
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
                  Select participating members and choose equal, exact, or percentage splitting.
                </p>
              </div>
              <div className="split-section-actions">
                {(selectedGroup || isEditing) &&
                  participatingMembers.length < members.length && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleSelectAllMembers}
                    >
                      Select all ({members.length})
                    </Button>
                  )}
                {values.splitType === 'custom' &&
                  (selectedGroup || isEditing) &&
                  hasValidAmount &&
                  participatingMembers.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleAutoFillEqual}
                    >
                      Auto-fill equal
                    </Button>
                  )}
                {values.splitType === 'percentage' &&
                  (selectedGroup || isEditing) &&
                  participatingMembers.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleAutoFillEqualPercentages}
                    >
                      Auto-fill equal %
                    </Button>
                  )}
              </div>
            </div>

            <div
              className="split-type-grid split-type-grid--three"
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
                  Divide total evenly across selected members.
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
                <span className="split-type-option__title">Exact Amount</span>
                <span className="split-type-option__desc">
                  Enter an exact ₹ share for each selected member.
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={values.splitType === 'percentage'}
                className={`split-type-option ${
                  values.splitType === 'percentage' ? 'split-type-option--active' : ''
                }`}
                onClick={() => handleSplitTypeChange('percentage')}
              >
                <span className="split-type-option__title">Percentage</span>
                <span className="split-type-option__desc">
                  Enter % shares totaling exactly 100%.
                </span>
              </button>
            </div>

            {!selectedGroup && !isEditing ? (
              <div className="members-empty">
                <p className="members-empty__title">No group selected yet</p>
                <p className="members-empty__text">
                  Select a group above to load its members and calculate shares.
                </p>
              </div>
            ) : (
              <>
                <ul className="split-members-list" aria-label="Member share breakdown">
                  {members.map((member) => {
                    const isSelected = selectedSet.has(member.id);
                    const equalEntry = equalShareMap.get(member.id);
                    const pctEntry = percentageShareMap.get(member.id);
                    const isPayer = values.paidBy === member.id;

                    return (
                      <li
                        key={member.id}
                        className={`split-member-row ${
                          isSelected ? '' : 'split-member-row--excluded'
                        }`}
                      >
                        <div className="member-item__left">
                          <input
                            type="checkbox"
                            className="split-member-checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleMember(member.id)}
                            aria-label={`Include ${member.name} in split`}
                          />
                          <span className="member-item__avatar" aria-hidden="true">
                            {getInitials(member.name)}
                          </span>
                          <div className="member-item__info">
                            <p className="member-item__name">
                              {member.name}
                              {isPayer && (
                                <span className="split-payer-tag">Payer</span>
                              )}
                              {member.isFormer && (
                                <span className="split-former-tag">Former</span>
                              )}
                            </p>
                            <p className="member-item__email">{member.email}</p>
                          </div>
                        </div>

                        {!isSelected ? (
                          <span className="split-excluded-tag">Excluded</span>
                        ) : values.splitType === 'equal' ? (
                          <span className="split-member-row__share">
                            {hasValidAmount
                              ? formatCurrency(equalEntry?.amount || 0)
                              : '₹0.00'}
                          </span>
                        ) : values.splitType === 'percentage' ? (
                          <div className="split-member-row__pct-group">
                            <span className="split-member-row__pct-preview">
                              {hasValidAmount
                                ? formatCurrency(pctEntry?.amount || 0)
                                : '₹0.00'}
                            </span>
                            <div className="split-member-row__pct-wrap">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                inputMode="decimal"
                                aria-label={`Percentage share for ${member.name}`}
                                placeholder="0"
                                value={percentages[member.id] ?? ''}
                                onChange={(event) =>
                                  handlePercentageChange(
                                    member.id,
                                    event.target.value
                                  )
                                }
                                className={`hs-input split-member-row__pct-input ${
                                  errors.split ? 'hs-input--error' : ''
                                }`}
                              />
                              <span className="hs-input-suffix" aria-hidden="true">
                                %
                              </span>
                            </div>
                          </div>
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
                    values.splitType === 'custom' && hasValidAmount && participatingMembers.length > 0
                      ? customMatched
                        ? 'split-summary-bar--matched'
                        : 'split-summary-bar--mismatch'
                      : values.splitType === 'percentage' && participatingMembers.length > 0
                        ? pctMatched
                          ? 'split-summary-bar--matched'
                          : 'split-summary-bar--mismatch'
                        : ''
                  }`}
                >
                  <div className="split-summary-bar__totals">
                    <span className="split-summary-bar__label">
                      {values.splitType === 'equal'
                        ? 'Total divided equally'
                        : values.splitType === 'percentage'
                          ? 'Total percentage allocated'
                          : 'Total of individual shares'}
                    </span>
                    <span className="split-summary-bar__value">
                      {values.splitType === 'equal'
                        ? `${formatCurrency(hasValidAmount ? Number(values.amount) : 0)} (${participatingMembers.length} of ${members.length} ${members.length === 1 ? 'member' : 'members'})`
                        : values.splitType === 'percentage'
                          ? `${Number((percentageScaledTotal / PERCENT_SCALE).toFixed(4))}% of 100%`
                          : `${formatCurrency(customAllocatedPaise / 100)} of ${formatCurrency(hasValidAmount ? Number(values.amount) : 0)}`}
                    </span>
                  </div>

                  <span
                    className={`split-summary-bar__status split-summary-bar__status--${splitStatusClass}`}
                  >
                    {splitStatusText}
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
              {submitting
                ? isEditing
                  ? 'Saving Changes...'
                  : 'Saving Expense...'
                : isEditing
                  ? 'Save Changes'
                  : 'Save Expense'}
            </Button>
          </div>
        </div>

        {/* Summary Card */}
        <aside className="form-section-card group-preview" aria-label="Expense summary">
          <div className="form-section-card__header">
            <div>
              <h2 className="form-section-card__title">Expense Summary</h2>
              <p className="form-section-card__subtitle">
                Review details before {isEditing ? 'updating' : 'saving'}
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
                {selectedGroup?.name || editingExpense?.groupName || '—'}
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
              <span className="expense-summary-row__value">{splitTypeLabel}</span>
            </div>
            <div className="expense-summary-row">
              <span className="expense-summary-row__label">Participants</span>
              <span className="expense-summary-row__value">
                {selectedGroup || isEditing
                  ? `${participatingMembers.length} of ${members.length} ${
                      members.length === 1 ? 'member' : 'members'
                    }`
                  : '—'}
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
            Expenses and calculated splits are validated in integer paise and saved on the backend.
          </div>
        </aside>
      </form>
    </>
  );
}
