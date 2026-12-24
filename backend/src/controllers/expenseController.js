import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { Group } from '../models/Group.js';
import { GroupMember } from '../models/GroupMember.js';
import { Split } from '../models/Split.js';
import { AppError } from '../utils/AppError.js';
import {
  PERCENT_SCALE,
  PERCENT_TOTAL_SCALED,
  calculateEqualShares,
  calculatePercentageShares,
  formatCurrency,
  formatDisplayDate,
  fromPaise,
  normalizeEmail,
  toPaise,
} from '../utils/money.js';
import {
  runWithOptionalTransaction,
  withSession,
} from '../utils/transaction.js';
import { findAccessibleGroup } from './groupController.js';

function serializeExpense(expense, currentUserEmail, options = {}) {
  const userEmail = normalizeEmail(currentUserEmail);
  const payerEmail = normalizeEmail(expense.paidBy?.email);
  const isPaidByUser = payerEmail === userEmail;
  const userSplit = (expense.splits || []).find(
    (split) => normalizeEmail(split.email) === userEmail
  );

  let shareLabel = `${(expense.splits || []).length} members split`;
  let shareTone = 'owed';

  if (isPaidByUser) {
    const othersOwePaise = Math.max(
      0,
      expense.amountPaise - (userSplit?.amountPaise || 0)
    );
    shareLabel =
      othersOwePaise > 0
        ? `You get ${formatCurrency(fromPaise(othersOwePaise))}`
        : 'Paid for yourself';
    shareTone = 'owed';
  } else if (userSplit && userSplit.amountPaise > 0) {
    shareLabel = `You owe ${formatCurrency(fromPaise(userSplit.amountPaise))}`;
    shareTone = 'owe';
  } else {
    shareLabel = 'Not included';
    shareTone = 'owed';
  }

  return {
    id: String(expense._id),
    title: expense.description,
    description: expense.description,
    paidBy: isPaidByUser ? 'Paid by you' : `Paid by ${expense.paidBy?.name}`,
    paidByDetails: expense.paidBy,
    groupId: String(expense.groupId),
    groupName: expense.groupName,
    date: formatDisplayDate(expense.date),
    isoDate: new Date(expense.date).toISOString().slice(0, 10),
    rawAmount: expense.amount,
    amountPaise: expense.amountPaise,
    amount: formatCurrency(expense.amount),
    splitType: expense.splitType,
    splits: (expense.splits || []).map((split) => ({
      memberId: String(split.memberId),
      name: split.name,
      email: normalizeEmail(split.email),
      amountPaise: split.amountPaise,
      amount: split.amount,
      ...(typeof split.percentage === 'number' && Number.isFinite(split.percentage)
        ? { percentage: split.percentage }
        : {}),
    })),
    shareLabel,
    shareTone,
    canEdit: Boolean(options.canEdit),
    createdAt: expense.createdAt,
    updatedAt: expense.updatedAt,
  };
}

function hasMoreThanTwoDecimals(value, num) {
  const raw = typeof value === 'string' ? value.trim() : String(value);
  if (/^-?\d+\.\d{3,}$/.test(raw)) return true;
  if (/[eE][+-]?\d+$/.test(raw)) {
    const [mantissa, expPart] = raw.split(/[eE]/);
    const exp = Number(expPart);
    const fracDigits = (mantissa.split('.')[1] || '').length;
    if (fracDigits - exp > 2) return true;
  }
  return Math.abs(num * 100 - Math.round(num * 100)) > 1e-6;
}

function parseFiniteAmount(value, fieldLabel = 'Amount') {
  if (typeof value === 'boolean' || value === null || value === undefined) {
    throw new AppError(`${fieldLabel} must be a valid number.`, 400);
  }
  if (typeof value === 'string' && value.trim() === '') {
    throw new AppError(`${fieldLabel} must be a valid number.`, 400);
  }
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new AppError(`${fieldLabel} must be a valid number.`, 400);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new AppError(`${fieldLabel} must be a valid number.`, 400);
  }
  if (hasMoreThanTwoDecimals(value, num)) {
    throw new AppError(
      `${fieldLabel} cannot have more than 2 decimal places.`,
      400
    );
  }
  const paise = toPaise(num);
  if (!Number.isSafeInteger(paise)) {
    throw new AppError(`${fieldLabel} is out of supported range.`, 400);
  }
  return { num, paise };
}

function parseFinitePercentage(value, fieldLabel = 'Percentage') {
  if (typeof value === 'boolean' || value === null || value === undefined) {
    throw new AppError(`${fieldLabel} must be a valid number.`, 400);
  }
  if (typeof value === 'string' && value.trim() === '') {
    throw new AppError(`${fieldLabel} must be a valid number.`, 400);
  }
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new AppError(`${fieldLabel} must be a valid number.`, 400);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new AppError(`${fieldLabel} must be a valid number.`, 400);
  }
  if (num < 0 || num > 100) {
    throw new AppError(`${fieldLabel} must be between 0% and 100%.`, 400);
  }
  const scaled = Math.round(num * PERCENT_SCALE);
  if (!Number.isSafeInteger(scaled)) {
    throw new AppError(`${fieldLabel} is out of supported range.`, 400);
  }
  return { num: Number((scaled / PERCENT_SCALE).toFixed(4)), scaled };
}

function buildMemberPool(group, existingExpense = null) {
  const pool = [];
  const seenEmails = new Set();

  for (const member of group.members || []) {
    const email = normalizeEmail(member.email);
    pool.push({
      _id: member._id,
      memberId: String(member._id),
      name: member.name,
      email,
      userId: member.userId || null,
      isFormer: false,
    });
    seenEmails.add(email);
  }

  // Preserve historical/deleted members when editing an existing expense so
  // editing other fields or amounts does not lose attribution.
  if (existingExpense) {
    const historical = [
      existingExpense.paidBy,
      ...(existingExpense.splits || []),
    ].filter(Boolean);

    for (const item of historical) {
      const email = normalizeEmail(item.email);
      if (!email || seenEmails.has(email)) continue;
      pool.push({
        _id: item.memberId,
        memberId: String(item.memberId),
        name: item.name,
        email,
        userId: null,
        isFormer: true,
      });
      seenEmails.add(email);
    }
  }

  return pool;
}

function resolveMemberFromPool(pool, rawId, rawEmail) {
  const hasMemberId = typeof rawId === 'string' && rawId.trim() !== '';
  const hasEmail = typeof rawEmail === 'string' && rawEmail.trim() !== '';

  if (hasMemberId) {
    const key = rawId.trim();
    const byId = pool.find((m) => String(m.memberId) === key);
    if (byId) return byId;
    const byEmailKey = pool.find(
      (m) => normalizeEmail(m.email) === normalizeEmail(key)
    );
    if (byEmailKey) return byEmailKey;
    return null;
  }

  if (hasEmail) {
    return (
      pool.find((m) => normalizeEmail(m.email) === normalizeEmail(rawEmail)) ||
      null
    );
  }

  return null;
}

function computeSplitsForExpense({
  splitType,
  totalPaise,
  memberPool,
  participantIds,
  customSplits,
  fallbackParticipants,
  fallbackPercentageSplits,
}) {
  if (splitType === 'equal') {
    let participatingMembers;

    if (participantIds !== undefined) {
      if (!Array.isArray(participantIds) || participantIds.length === 0) {
        throw new AppError(
          'Select at least one member to split this expense.',
          400
        );
      }

      const seenParticipantIds = new Set();
      participatingMembers = [];

      for (const rawId of participantIds) {
        if (typeof rawId !== 'string' || !rawId.trim()) {
          throw new AppError(
            'Each participant ID must be a non-empty string.',
            400
          );
        }
        const member = resolveMemberFromPool(memberPool, rawId, '');
        if (!member) {
          throw new AppError(
            'Selected participant is not a member of this group.',
            400
          );
        }

        const key = normalizeEmail(member.email);
        if (seenParticipantIds.has(key)) {
          throw new AppError(
            `Duplicate participant entry for member: ${member.name}`,
            400
          );
        }
        seenParticipantIds.add(key);
        participatingMembers.push(member);
      }
    } else if (fallbackParticipants && fallbackParticipants.length > 0) {
      participatingMembers = fallbackParticipants;
    } else {
      participatingMembers = memberPool.filter((m) => !m.isFormer);
    }

    if (participatingMembers.length === 0) {
      throw new AppError(
        'Select at least one member to split this expense.',
        400
      );
    }

    return calculateEqualShares(totalPaise, participatingMembers);
  }

  if (splitType === 'percentage') {
    const sourceSplits =
      customSplits !== undefined ? customSplits : fallbackPercentageSplits;

    if (!Array.isArray(sourceSplits) || sourceSplits.length === 0) {
      throw new AppError(
        'Percentage splits array is required when splitType is "percentage".',
        400
      );
    }

    let totalScaledPct = 0;
    const seenEmails = new Set();
    const percentageEntries = [];

    for (const item of sourceSplits) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new AppError(
          'Each percentage split entry must be a valid object.',
          400
        );
      }

      const member = resolveMemberFromPool(
        memberPool,
        item.memberId,
        item.email
      );
      if (!member) {
        throw new AppError('Split includes a member not in this group.', 400);
      }

      const emailKey = normalizeEmail(member.email);
      if (seenEmails.has(emailKey)) {
        throw new AppError(
          `Duplicate split entry for member: ${member.name}`,
          400
        );
      }
      seenEmails.add(emailKey);

      const { num: pctNum, scaled: pctScaled } = parseFinitePercentage(
        item.percentage,
        `Percentage for ${member.name}`
      );
      totalScaledPct += pctScaled;
      percentageEntries.push({
        member,
        percentage: pctNum,
      });
    }

    if (totalScaledPct !== PERCENT_TOTAL_SCALED) {
      const diffPct = Math.abs(PERCENT_TOTAL_SCALED - totalScaledPct) / PERCENT_SCALE;
      const formattedDiff = diffPct.toFixed(
        diffPct % 1 === 0 ? 0 : Math.min(4, String(diffPct).split('.')[1]?.length || 2)
      );
      throw new AppError(
        totalScaledPct < PERCENT_TOTAL_SCALED
          ? `Percentages must total exactly 100% (${formattedDiff}% remaining).`
          : `Percentages must total exactly 100% (${formattedDiff}% over 100%).`,
        400
      );
    }

    return calculatePercentageShares(totalPaise, percentageEntries);
  }

  // Exact amount ("custom") split
  if (!Array.isArray(customSplits) || customSplits.length === 0) {
    throw new AppError(
      'Custom splits array is required when splitType is "custom".',
      400
    );
  }

  let allocatedPaise = 0;
  const seenEmails = new Set();
  const computedSplits = [];

  for (const item of customSplits) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new AppError(
        'Each custom split entry must be a valid object.',
        400
      );
    }

    const member = resolveMemberFromPool(memberPool, item.memberId, item.email);
    if (!member) {
      throw new AppError('Split includes a member not in this group.', 400);
    }

    const emailKey = normalizeEmail(member.email);
    if (seenEmails.has(emailKey)) {
      throw new AppError(
        `Duplicate split entry for member: ${member.name}`,
        400
      );
    }
    seenEmails.add(emailKey);

    const { num: shareNum, paise: sharePaise } = parseFiniteAmount(
      item.amount,
      `Share amount for ${member.name}`
    );
    if (shareNum < 0 || sharePaise < 0) {
      throw new AppError(
        'Individual share amounts must be non-negative.',
        400
      );
    }

    allocatedPaise += sharePaise;
    computedSplits.push({
      memberId: String(member.memberId),
      name: member.name,
      email: emailKey,
      amountPaise: sharePaise,
      amount: fromPaise(sharePaise),
    });
  }

  if (allocatedPaise !== totalPaise) {
    const diff = Math.abs(totalPaise - allocatedPaise) / 100;
    throw new AppError(
      `Custom split shares must equal the total amount (difference: ₹${diff.toFixed(2)}).`,
      400
    );
  }

  return computedSplits;
}

async function buildStandaloneSplitDocs({
  expenseId,
  group,
  computedSplits,
  session,
}) {
  const existingGroupMembers = await GroupMember.find(
    { groupId: group._id },
    null,
    withSession(session)
  ).lean();
  const gmByEmail = new Map(
    existingGroupMembers.map((gm) => [normalizeEmail(gm.email), gm])
  );
  const embeddedByEmail = new Map(
    (group.members || []).map((m) => [normalizeEmail(m.email), m])
  );

  return computedSplits.map((split) => {
    const email = normalizeEmail(split.email);
    const gm = gmByEmail.get(email);
    const embedded = embeddedByEmail.get(email);
    return {
      expenseId,
      groupId: group._id,
      groupMemberId: gm?._id || null,
      memberId: String(split.memberId),
      userId: gm?.userId || embedded?.userId || null,
      name: split.name,
      email,
      amountPaise: split.amountPaise,
      amount: split.amount,
      percentage:
        typeof split.percentage === 'number' && Number.isFinite(split.percentage)
          ? split.percentage
          : null,
    };
  });
}

function parseDateQueryBound(value, label, isEndOfDay = false) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(`Invalid ${label} query parameter.`, 400);
  }
  const trimmed = value.trim();
  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
      ? `${trimmed}T${isEndOfDay ? '23:59:59.999Z' : '00:00:00.000Z'}`
      : trimmed
  );
  if (Number.isNaN(date.getTime())) {
    throw new AppError(`Invalid ${label} query parameter.`, 400);
  }
  return date;
}

function assertValidExpenseId(id) {
  if (typeof id !== 'string' || !mongoose.Types.ObjectId.isValid(id.trim())) {
    throw new AppError('Invalid identifier format for field "_id".', 400);
  }
  return id.trim();
}

export async function getExpenses(req, res) {
  let filter = {};
  const groupCreatorMap = new Map();

  if (req.query.groupId !== undefined && req.query.groupId !== '') {
    if (typeof req.query.groupId !== 'string' || !req.query.groupId.trim()) {
      throw new AppError('Invalid groupId query parameter.', 400);
    }
    const group = await findAccessibleGroup(req.query.groupId.trim(), req.user);
    groupCreatorMap.set(String(group._id), String(group.createdBy));
    filter.groupId = group._id;
  } else {
    const userEmail = normalizeEmail(req.user.email);
    const groups = await Group.find({
      $or: [{ createdBy: req.user._id }, { 'members.email': userEmail }],
    })
      .select('_id createdBy')
      .lean();

    for (const group of groups) {
      groupCreatorMap.set(String(group._id), String(group.createdBy));
    }
    filter.groupId = { $in: groups.map((group) => group._id) };
  }

  const startRaw = req.query.startDate ?? req.query.from;
  const endRaw = req.query.endDate ?? req.query.to;
  if ((startRaw !== undefined && startRaw !== '') || (endRaw !== undefined && endRaw !== '')) {
    const dateFilter = {};
    let startDate = null;
    let endDate = null;

    if (startRaw !== undefined && startRaw !== '') {
      startDate = parseDateQueryBound(startRaw, 'startDate', false);
      dateFilter.$gte = startDate;
    }
    if (endRaw !== undefined && endRaw !== '') {
      endDate = parseDateQueryBound(endRaw, 'endDate', true);
      dateFilter.$lte = endDate;
    }
    if (startDate && endDate && startDate > endDate) {
      throw new AppError('Start date cannot be after end date.', 400);
    }
    filter.date = dateFilter;
  }

  const expenses = await Expense.find(filter)
    .sort({ date: -1, createdAt: -1 })
    .lean();

  const currentUserId = String(req.user._id);
  const serialized = expenses.map((expense) => {
    const isExpenseCreator = String(expense.createdBy) === currentUserId;
    const isGroupCreator =
      groupCreatorMap.get(String(expense.groupId)) === currentUserId;
    return serializeExpense(expense, req.user.email, {
      canEdit: isExpenseCreator || isGroupCreator,
    });
  });

  res.status(200).json({
    status: 'success',
    results: serialized.length,
    expenses: serialized,
  });
}

export async function getExpenseById(req, res) {
  const expenseId = assertValidExpenseId(req.params.id);
  const expense = await Expense.findById(expenseId).lean();
  if (!expense) {
    throw new AppError('Expense not found.', 404);
  }
  const group = await findAccessibleGroup(expense.groupId, req.user);
  const canEdit =
    String(expense.createdBy) === String(req.user._id) ||
    String(group.createdBy) === String(req.user._id);

  res.status(200).json({
    status: 'success',
    expense: serializeExpense(expense, req.user.email, { canEdit }),
  });
}

export async function createExpense(req, res) {
  const {
    description,
    amount,
    groupId,
    paidBy,
    date,
    splitType = 'equal',
    participantIds,
    splits: customSplits,
  } = req.body || {};

  const trimmedDescription =
    typeof description === 'string' ? description.trim() : '';
  if (trimmedDescription.length < 2) {
    throw new AppError('Expense description is required.', 400);
  }

  const { num: totalNum, paise: totalPaise } = parseFiniteAmount(
    amount,
    'Amount'
  );
  if (totalNum <= 0 || totalPaise <= 0) {
    throw new AppError('Amount must be greater than zero.', 400);
  }

  if (typeof groupId !== 'string' || !groupId.trim()) {
    throw new AppError('Please select a group.', 400);
  }

  if (typeof paidBy !== 'string' || !paidBy.trim()) {
    throw new AppError('Please select who paid.', 400);
  }

  if (!['equal', 'custom', 'percentage'].includes(splitType)) {
    throw new AppError(
      'Split type must be "equal", "custom", or "percentage".',
      400
    );
  }

  const group = await findAccessibleGroup(groupId.trim(), req.user);
  const memberPool = buildMemberPool(group);
  const payerMember = resolveMemberFromPool(memberPool, paidBy.trim(), '');

  if (!payerMember) {
    throw new AppError('Selected payer is not a member of this group.', 400);
  }

  const expenseDate = date ? new Date(date) : new Date();
  if (Number.isNaN(expenseDate.getTime())) {
    throw new AppError('Please provide a valid expense date.', 400);
  }

  const computedSplits = computeSplitsForExpense({
    splitType,
    totalPaise,
    memberPool,
    participantIds,
    customSplits,
  });

  const expense = await runWithOptionalTransaction(async (session) => {
    const createPayload = {
      description: trimmedDescription,
      amountPaise: totalPaise,
      amount: fromPaise(totalPaise),
      groupId: group._id,
      groupName: group.name,
      paidBy: {
        memberId: String(payerMember.memberId),
        name: payerMember.name,
        email: normalizeEmail(payerMember.email),
      },
      date: expenseDate,
      splitType,
      splits: computedSplits,
      createdBy: req.user._id,
    };

    const createdResult = session
      ? await Expense.create([createPayload], { session })
      : await Expense.create(createPayload);
    const createdExpense = Array.isArray(createdResult)
      ? createdResult[0]
      : createdResult;

    const splitDocs = await buildStandaloneSplitDocs({
      expenseId: createdExpense._id,
      group,
      computedSplits,
      session,
    });

    try {
      await Split.insertMany(splitDocs, withSession(session));
    } catch (syncError) {
      if (!session && typeof createdExpense.deleteOne === 'function') {
        await createdExpense.deleteOne();
      }
      throw syncError;
    }

    return createdExpense;
  });

  res.status(201).json({
    status: 'success',
    expense: serializeExpense(expense.toObject(), req.user.email, {
      canEdit: true,
    }),
  });
}

export async function updateExpense(req, res) {
  const expenseId = assertValidExpenseId(req.params.id);
  const expense = await Expense.findById(expenseId);
  if (!expense) {
    throw new AppError('Expense not found.', 404);
  }

  const group = await findAccessibleGroup(expense.groupId, req.user);
  const isExpenseCreator = String(expense.createdBy) === String(req.user._id);
  const isGroupCreator = String(group.createdBy) === String(req.user._id);

  if (!isExpenseCreator && !isGroupCreator) {
    throw new AppError(
      'Only the expense creator or group creator can edit this expense.',
      403
    );
  }

  const body = req.body || {};
  const memberPool = buildMemberPool(group, expense);

  const nextDescription =
    body.description !== undefined
      ? typeof body.description === 'string'
        ? body.description.trim()
        : ''
      : expense.description;
  if (nextDescription.length < 2) {
    throw new AppError('Expense description is required.', 400);
  }

  let nextAmountPaise = expense.amountPaise;
  if (body.amount !== undefined) {
    const { num, paise } = parseFiniteAmount(body.amount, 'Amount');
    if (num <= 0 || paise <= 0) {
      throw new AppError('Amount must be greater than zero.', 400);
    }
    nextAmountPaise = paise;
  }

  let nextPaidBy = expense.paidBy;
  if (body.paidBy !== undefined) {
    if (typeof body.paidBy !== 'string' || !body.paidBy.trim()) {
      throw new AppError('Please select who paid.', 400);
    }
    const payerMember = resolveMemberFromPool(
      memberPool,
      body.paidBy.trim(),
      ''
    );
    if (!payerMember) {
      throw new AppError('Selected payer is not a member of this group.', 400);
    }
    nextPaidBy = {
      memberId: String(payerMember.memberId),
      name: payerMember.name,
      email: normalizeEmail(payerMember.email),
    };
  }

  let nextDate = expense.date;
  if (body.date !== undefined) {
    const parsedDate = new Date(body.date);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new AppError('Please provide a valid expense date.', 400);
    }
    nextDate = parsedDate;
  }

  const nextSplitType =
    body.splitType !== undefined ? body.splitType : expense.splitType;
  if (!['equal', 'custom', 'percentage'].includes(nextSplitType)) {
    throw new AppError(
      'Split type must be "equal", "custom", or "percentage".',
      400
    );
  }

  const splitInputsProvided =
    body.participantIds !== undefined ||
    body.splits !== undefined ||
    body.splitType !== undefined ||
    body.amount !== undefined;

  let nextSplits = (expense.splits || []).map((s) => ({
    memberId: String(s.memberId),
    name: s.name,
    email: normalizeEmail(s.email),
    amountPaise: s.amountPaise,
    amount: s.amount,
    ...(typeof s.percentage === 'number' && Number.isFinite(s.percentage)
      ? { percentage: s.percentage }
      : {}),
  }));

  if (splitInputsProvided) {
    const fallbackParticipants = (expense.splits || []).map((s) => ({
      _id: s.memberId,
      memberId: String(s.memberId),
      name: s.name,
      email: normalizeEmail(s.email),
    }));
    const fallbackPercentageSplits =
      expense.splitType === 'percentage'
        ? (expense.splits || []).map((s) => ({
            memberId: String(s.memberId),
            email: normalizeEmail(s.email),
            percentage: s.percentage,
          }))
        : undefined;

    nextSplits = computeSplitsForExpense({
      splitType: nextSplitType,
      totalPaise: nextAmountPaise,
      memberPool,
      participantIds: body.participantIds,
      customSplits:
        body.splits !== undefined
          ? body.splits
          : nextSplitType === 'custom'
            ? (expense.splits || []).map((s) => ({
                memberId: String(s.memberId),
                email: normalizeEmail(s.email),
                amount: s.amount,
              }))
            : undefined,
      fallbackParticipants,
      fallbackPercentageSplits,
    });
  }

  const previousSnapshot = {
    description: expense.description,
    amountPaise: expense.amountPaise,
    amount: expense.amount,
    paidBy: {
      memberId: String(expense.paidBy?.memberId),
      name: expense.paidBy?.name,
      email: normalizeEmail(expense.paidBy?.email),
    },
    date: expense.date,
    splitType: expense.splitType,
    splits: (expense.splits || []).map((s) => ({
      memberId: String(s.memberId),
      name: s.name,
      email: normalizeEmail(s.email),
      amountPaise: s.amountPaise,
      amount: s.amount,
      ...(typeof s.percentage === 'number' && Number.isFinite(s.percentage)
        ? { percentage: s.percentage }
        : {}),
    })),
  };

  const updatedExpense = await runWithOptionalTransaction(async (session) => {
    const previousSplitDocs = session
      ? null
      : await Split.find({ expenseId: expense._id }).lean();

    expense.description = nextDescription;
    expense.amountPaise = nextAmountPaise;
    expense.amount = fromPaise(nextAmountPaise);
    expense.paidBy = nextPaidBy;
    expense.date = nextDate;
    expense.splitType = nextSplitType;
    expense.splits = nextSplits;

    await expense.save(withSession(session));

    const newSplitDocs = await buildStandaloneSplitDocs({
      expenseId: expense._id,
      group,
      computedSplits: nextSplits,
      session,
    });

    try {
      await Split.deleteMany({ expenseId: expense._id }, withSession(session));
      await Split.insertMany(newSplitDocs, withSession(session));
    } catch (syncError) {
      if (!session) {
        // Best-effort rollback when MongoDB transactions are unavailable
        expense.description = previousSnapshot.description;
        expense.amountPaise = previousSnapshot.amountPaise;
        expense.amount = previousSnapshot.amount;
        expense.paidBy = previousSnapshot.paidBy;
        expense.date = previousSnapshot.date;
        expense.splitType = previousSnapshot.splitType;
        expense.splits = previousSnapshot.splits;
        await expense.save();

        if (previousSplitDocs && previousSplitDocs.length > 0) {
          await Split.deleteMany({ expenseId: expense._id });
          await Split.insertMany(previousSplitDocs);
        }
      }
      throw syncError;
    }

    return expense;
  });

  res.status(200).json({
    status: 'success',
    expense: serializeExpense(updatedExpense.toObject(), req.user.email, {
      canEdit: true,
    }),
  });
}

export async function deleteExpense(req, res) {
  const expenseId = assertValidExpenseId(req.params.id);
  const expense = await Expense.findById(expenseId);
  if (!expense) {
    throw new AppError('Expense not found.', 404);
  }
  const group = await findAccessibleGroup(expense.groupId, req.user);

  const isExpenseCreator = String(expense.createdBy) === String(req.user._id);
  const isGroupCreator = String(group.createdBy) === String(req.user._id);

  if (!isExpenseCreator && !isGroupCreator) {
    throw new AppError(
      'Only the expense creator or group creator can delete this expense.',
      403
    );
  }

  await runWithOptionalTransaction(async (session) => {
    await Split.deleteMany({ expenseId: expense._id }, withSession(session));
    await expense.deleteOne(withSession(session));
  });

  res.status(200).json({
    status: 'success',
    message: 'Expense deleted successfully.',
  });
}
