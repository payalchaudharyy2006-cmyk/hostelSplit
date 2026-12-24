import { Expense } from '../models/Expense.js';
import { Group } from '../models/Group.js';
import { GroupMember } from '../models/GroupMember.js';
import { Split } from '../models/Split.js';
import { AppError } from '../utils/AppError.js';
import {
  calculateEqualShares,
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

function serializeExpense(expense, currentUserEmail) {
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
    splits: expense.splits,
    shareLabel,
    shareTone,
    createdAt: expense.createdAt,
  };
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
  const paise = toPaise(num);
  if (!Number.isSafeInteger(paise)) {
    throw new AppError(`${fieldLabel} is out of supported range.`, 400);
  }
  return { num, paise };
}

export async function getExpenses(req, res) {
  let filter;

  if (req.query.groupId !== undefined) {
    if (typeof req.query.groupId !== 'string' || !req.query.groupId.trim()) {
      throw new AppError('Invalid groupId query parameter.', 400);
    }
    const group = await findAccessibleGroup(req.query.groupId.trim(), req.user);
    filter = { groupId: group._id };
  } else {
    const userEmail = normalizeEmail(req.user.email);
    const groups = await Group.find({
      $or: [{ createdBy: req.user._id }, { 'members.email': userEmail }],
    })
      .select('_id')
      .lean();

    const groupIds = groups.map((group) => group._id);
    filter = { groupId: { $in: groupIds } };
  }

  const expenses = await Expense.find(filter)
    .sort({ date: -1, createdAt: -1 })
    .lean();

  const serialized = expenses.map((expense) =>
    serializeExpense(expense, req.user.email)
  );

  res.status(200).json({
    status: 'success',
    results: serialized.length,
    expenses: serialized,
  });
}

export async function getExpenseById(req, res) {
  const expense = await Expense.findById(req.params.id).lean();
  if (!expense) {
    throw new AppError('Expense not found.', 404);
  }
  await findAccessibleGroup(expense.groupId, req.user);

  res.status(200).json({
    status: 'success',
    expense: serializeExpense(expense, req.user.email),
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
    splits: customSplits,
  } = req.body || {};

  const trimmedDescription =
    typeof description === 'string' ? description.trim() : '';
  if (trimmedDescription.length < 2) {
    throw new AppError('Expense description is required.', 400);
  }

  const { num: totalNum, paise: totalPaise } = parseFiniteAmount(amount, 'Amount');
  if (totalNum <= 0 || totalPaise <= 0) {
    throw new AppError('Amount must be greater than zero.', 400);
  }

  if (typeof groupId !== 'string' || !groupId.trim()) {
    throw new AppError('Please select a group.', 400);
  }

  if (typeof paidBy !== 'string' || !paidBy.trim()) {
    throw new AppError('Please select who paid.', 400);
  }

  if (!['equal', 'custom'].includes(splitType)) {
    throw new AppError('Split type must be "equal" or "custom".', 400);
  }

  const group = await findAccessibleGroup(groupId.trim(), req.user);
  const payerKey = paidBy.trim();
  const payerMember = group.members.find(
    (member) =>
      String(member._id) === payerKey ||
      normalizeEmail(member.email) === normalizeEmail(payerKey)
  );

  if (!payerMember) {
    throw new AppError('Selected payer is not a member of this group.', 400);
  }

  const expenseDate = date ? new Date(date) : new Date();
  if (Number.isNaN(expenseDate.getTime())) {
    throw new AppError('Please provide a valid expense date.', 400);
  }

  let computedSplits;
  if (splitType === 'equal') {
    computedSplits = calculateEqualShares(totalPaise, group.members);
  } else {
    if (!Array.isArray(customSplits) || customSplits.length === 0) {
      throw new AppError(
        'Custom splits array is required when splitType is "custom".',
        400
      );
    }

    let allocatedPaise = 0;
    const seenMemberIds = new Set();
    computedSplits = [];

    for (const item of customSplits) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new AppError('Each custom split entry must be a valid object.', 400);
      }

      const hasMemberId = typeof item.memberId === 'string' && item.memberId.trim() !== '';
      const hasEmail = typeof item.email === 'string' && item.email.trim() !== '';
      const member = group.members.find(
        (m) =>
          (hasMemberId && String(m._id) === item.memberId.trim()) ||
          (!hasMemberId && hasEmail && normalizeEmail(m.email) === normalizeEmail(item.email))
      );
      if (!member) {
        throw new AppError('Split includes a member not in this group.', 400);
      }

      const memberId = String(member._id);
      if (seenMemberIds.has(memberId)) {
        throw new AppError(
          `Duplicate split entry for member: ${member.name}`,
          400
        );
      }
      seenMemberIds.add(memberId);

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
        memberId: String(member._id),
        name: member.name,
        email: normalizeEmail(member.email),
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
  }

  const expense = await runWithOptionalTransaction(async (session) => {
    const createPayload = {
      description: trimmedDescription,
      amountPaise: totalPaise,
      amount: fromPaise(totalPaise),
      groupId: group._id,
      groupName: group.name,
      paidBy: {
        memberId: String(payerMember._id),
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

    const splitDocs = computedSplits.map((split) => {
      const email = normalizeEmail(split.email);
      const gm = gmByEmail.get(email);
      const embedded = embeddedByEmail.get(email);
      return {
        expenseId: createdExpense._id,
        groupId: group._id,
        groupMemberId: gm?._id || null,
        memberId: String(split.memberId),
        userId: gm?.userId || embedded?.userId || null,
        name: split.name,
        email,
        amountPaise: split.amountPaise,
        amount: split.amount,
      };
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
    expense: serializeExpense(expense.toObject(), req.user.email),
  });
}

export async function deleteExpense(req, res) {
  const expense = await Expense.findById(req.params.id);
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
