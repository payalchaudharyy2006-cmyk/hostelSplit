import { Group } from '../models/Group.js';
import { Settlement } from '../models/Settlement.js';
import { AppError } from '../utils/AppError.js';
import {
  EMAIL_REGEX,
  formatDisplayDate,
  fromPaise,
  normalizeEmail,
  toPaise,
} from '../utils/money.js';
import { findAccessibleGroup } from './groupController.js';

const VALID_SETTLEMENT_STATUSES = new Set(['all', 'pending', 'completed']);

function parseStrictAmount(value, fieldLabel = 'Settlement amount') {
  if (
    typeof value === 'boolean' ||
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '') ||
    (typeof value !== 'number' && typeof value !== 'string')
  ) {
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
  if (num <= 0 || paise <= 0) {
    throw new AppError(`${fieldLabel} must be greater than zero.`, 400);
  }
  return paise;
}

function serializeSettlement(settlement) {
  return {
    id: String(settlement._id),
    groupId: String(settlement.groupId),
    groupName: settlement.groupName,
    fromName: settlement.fromName,
    fromEmail: settlement.fromEmail,
    toName: settlement.toName,
    toEmail: settlement.toEmail,
    amountPaise: settlement.amountPaise,
    amount: settlement.amount,
    status: settlement.status,
    date: formatDisplayDate(settlement.date),
    settledDate: settlement.settledDate
      ? formatDisplayDate(settlement.settledDate)
      : null,
    method: settlement.method,
    note: settlement.note || '',
    createdAt: settlement.createdAt,
  };
}

export async function getSettlements(req, res) {
  const statusFilter =
    req.query.status === undefined ? 'all' : req.query.status;

  if (
    typeof statusFilter !== 'string' ||
    !VALID_SETTLEMENT_STATUSES.has(statusFilter)
  ) {
    throw new AppError(
      'Invalid status filter. Allowed values: all, pending, completed.',
      400
    );
  }

  let groupIds;
  if (req.query.groupId !== undefined) {
    if (typeof req.query.groupId !== 'string' || !req.query.groupId.trim()) {
      throw new AppError('Invalid groupId query parameter.', 400);
    }
    const group = await findAccessibleGroup(req.query.groupId.trim(), req.user);
    groupIds = [group._id];
  } else {
    const userEmail = normalizeEmail(req.user.email);
    const groups = await Group.find({
      $or: [{ createdBy: req.user._id }, { 'members.email': userEmail }],
    })
      .select('_id')
      .lean();
    groupIds = groups.map((group) => group._id);
  }

  const allSettlements = groupIds.length
    ? await Settlement.find({ groupId: { $in: groupIds } })
        .sort({ createdAt: -1 })
        .lean()
    : [];

  const pendingList = allSettlements.filter((item) => item.status === 'pending');
  const completedList = allSettlements.filter(
    (item) => item.status === 'completed'
  );
  const totalToSettlePaise = pendingList.reduce(
    (sum, item) => sum + item.amountPaise,
    0
  );

  const filtered =
    statusFilter === 'pending'
      ? pendingList
      : statusFilter === 'completed'
        ? completedList
        : allSettlements;

  res.status(200).json({
    status: 'success',
    results: filtered.length,
    summary: {
      pendingCount: pendingList.length,
      completedCount: completedList.length,
      totalToSettlePaise,
      totalToSettle: fromPaise(totalToSettlePaise),
    },
    settlements: filtered.map(serializeSettlement),
  });
}

export async function getSettlementById(req, res) {
  const settlement = await Settlement.findById(req.params.id).lean();
  if (!settlement) {
    throw new AppError('Settlement not found.', 404);
  }
  await findAccessibleGroup(settlement.groupId, req.user);

  res.status(200).json({
    status: 'success',
    settlement: serializeSettlement(settlement),
  });
}

export async function createSettlement(req, res) {
  const { groupId, fromName, fromEmail, toName, toEmail, amount, note } =
    req.body || {};

  if (typeof groupId !== 'string' || !groupId.trim()) {
    throw new AppError('Group ID is required.', 400);
  }
  const group = await findAccessibleGroup(groupId.trim(), req.user);

  const amountPaise = parseStrictAmount(amount, 'Settlement amount');

  const normalizedFrom = normalizeEmail(fromEmail);
  const normalizedTo = normalizeEmail(toEmail);
  if (!EMAIL_REGEX.test(normalizedFrom) || !EMAIL_REGEX.test(normalizedTo)) {
    throw new AppError('Valid payer and receiver emails are required.', 400);
  }
  if (normalizedFrom === normalizedTo) {
    throw new AppError('Payer and receiver cannot be the same person.', 400);
  }

  const fromMember = group.members.find(
    (member) => normalizeEmail(member.email) === normalizedFrom
  );
  const toMember = group.members.find(
    (member) => normalizeEmail(member.email) === normalizedTo
  );
  const isCreatorEmail = (email) =>
    String(group.createdBy) === String(req.user._id) &&
    email === normalizeEmail(req.user.email);

  if ((!fromMember && !isCreatorEmail(normalizedFrom)) || (!toMember && !isCreatorEmail(normalizedTo))) {
    throw new AppError(
      'Both payer and receiver must be members of the selected group.',
      400
    );
  }

  const existingDuplicate = await Settlement.findOne({
    groupId: group._id,
    fromEmail: normalizedFrom,
    toEmail: normalizedTo,
    amountPaise,
    status: 'pending',
  });
  if (existingDuplicate) {
    throw new AppError(
      'An identical pending settlement already exists for this group.',
      409
    );
  }

  const resolvedFromName =
    typeof fromName === 'string' && fromName.trim()
      ? fromName.trim()
      : fromMember?.name || req.user.fullName || normalizedFrom;
  const resolvedToName =
    typeof toName === 'string' && toName.trim()
      ? toName.trim()
      : toMember?.name || req.user.fullName || normalizedTo;

  const settlement = await Settlement.create({
    groupId: group._id,
    groupName: group.name,
    fromName: resolvedFromName,
    fromEmail: normalizedFrom,
    toName: resolvedToName,
    toEmail: normalizedTo,
    amountPaise,
    amount: fromPaise(amountPaise),
    status: 'pending',
    method: 'Pending',
    note: typeof note === 'string' ? note.trim() : '',
    createdBy: req.user._id,
  });

  res.status(201).json({
    status: 'success',
    settlement: serializeSettlement(settlement.toObject()),
  });
}

export async function markSettlementSettled(req, res) {
  const settlement = await Settlement.findById(req.params.id);
  if (!settlement) {
    throw new AppError('Settlement not found.', 404);
  }
  const group = await findAccessibleGroup(settlement.groupId, req.user);

  const userEmail = normalizeEmail(req.user.email);
  const isParticipant =
    normalizeEmail(settlement.fromEmail) === userEmail ||
    normalizeEmail(settlement.toEmail) === userEmail;
  const isSettlementCreator =
    String(settlement.createdBy) === String(req.user._id);
  const isGroupCreator = String(group.createdBy) === String(req.user._id);

  if (!isParticipant && !isSettlementCreator && !isGroupCreator) {
    throw new AppError(
      'Only a participant, settlement creator, or group creator can mark this settlement as completed.',
      403
    );
  }

  if (settlement.status === 'completed') {
    throw new AppError('Settlement is already marked as completed.', 409);
  }

  const method =
    typeof req.body?.method === 'string' && req.body.method.trim()
      ? req.body.method.trim()
      : 'Marked manually';

  settlement.status = 'completed';
  settlement.settledDate = new Date();
  settlement.method = method;
  await settlement.save();

  res.status(200).json({
    status: 'success',
    settlement: serializeSettlement(settlement.toObject()),
  });
}
