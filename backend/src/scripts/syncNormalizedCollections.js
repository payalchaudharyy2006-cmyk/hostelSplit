import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { Expense } from '../models/Expense.js';
import { Group } from '../models/Group.js';
import { GroupMember } from '../models/GroupMember.js';
import { Settlement } from '../models/Settlement.js';
import { Split } from '../models/Split.js';
import { User } from '../models/User.js';
import { EMAIL_REGEX, normalizeEmail } from '../utils/money.js';

/**
 * Checks existing embedded/standalone data for duplicates that would violate
 * unique indexes BEFORE attempting to build indexes.
 */
export async function detectDuplicates() {
  const [groups, expenses, pendingSettlements] = await Promise.all([
    Group.find({}).lean(),
    Expense.find({}).lean(),
    Settlement.find({ status: 'pending' }).lean(),
  ]);

  const duplicateGroupMembers = [];
  for (const group of groups) {
    const seen = new Set();
    for (const member of group.members || []) {
      const email = normalizeEmail(member.email);
      if (seen.has(email)) {
        duplicateGroupMembers.push({ groupId: String(group._id), email });
      }
      seen.add(email);
    }
  }

  const duplicateSplits = [];
  for (const expense of expenses) {
    const seen = new Set();
    for (const split of expense.splits || []) {
      const email = normalizeEmail(split.email);
      if (seen.has(email)) {
        duplicateSplits.push({ expenseId: String(expense._id), email });
      }
      seen.add(email);
    }
  }

  const duplicatePendingSettlements = [];
  const seenSettlements = new Set();
  for (const s of pendingSettlements) {
    const key = `${s.groupId}|${normalizeEmail(s.fromEmail)}|${normalizeEmail(
      s.toEmail
    )}|${s.amountPaise}`;
    if (seenSettlements.has(key)) {
      duplicatePendingSettlements.push({
        settlementId: String(s._id),
        groupId: String(s.groupId),
        fromEmail: normalizeEmail(s.fromEmail),
        toEmail: normalizeEmail(s.toEmail),
        amountPaise: s.amountPaise,
      });
    }
    seenSettlements.add(key);
  }

  return {
    duplicateGroupMembers,
    duplicateSplits,
    duplicatePendingSettlements,
    hasDuplicates:
      duplicateGroupMembers.length > 0 ||
      duplicateSplits.length > 0 ||
      duplicatePendingSettlements.length > 0,
  };
}

/**
 * Idempotently backfills `groupmembers` from `groups.members` (and group creators)
 * and `splits` from `expenses.splits` using upserts. Safe to execute repeatedly.
 */
export async function syncNormalizedCollections({ ensureIndexes = false } = {}) {
  const duplicateReport = await detectDuplicates();
  if (ensureIndexes && duplicateReport.hasDuplicates) {
    const error = new Error(
      'Duplicate records detected. Resolve duplicates before building unique indexes.'
    );
    error.duplicateReport = duplicateReport;
    throw error;
  }

  const [users, groups, expenses] = await Promise.all([
    User.find({}).select('_id fullName email').lean(),
    Group.find({}).lean(),
    Expense.find({}).lean(),
  ]);

  const userById = new Map(users.map((u) => [String(u._id), u]));

  let groupMembersUpserted = 0;
  let groupMembersMatched = 0;
  let splitsUpserted = 0;
  let splitsMatched = 0;
  const skippedInvalidMembers = [];
  const skippedInvalidSplits = [];
  const gmLookup = new Map();

  for (const group of groups) {
    if (!group?._id) continue;
    const creator = userById.get(String(group.createdBy));
    const creatorEmail = normalizeEmail(creator?.email);

    const memberOps = [];
    const seenEmails = new Set();

    for (const member of group.members || []) {
      const email = normalizeEmail(member?.email);
      const name = typeof member?.name === 'string' ? member.name.trim() : '';

      if (!email || !EMAIL_REGEX.test(email) || name.length < 2) {
        skippedInvalidMembers.push({
          groupId: String(group._id),
          reason: !email || !EMAIL_REGEX.test(email) ? 'invalid_email' : 'invalid_name',
        });
        continue;
      }
      if (seenEmails.has(email)) continue;
      seenEmails.add(email);

      const isCreator = creatorEmail && email === creatorEmail;
      memberOps.push({
        groupId: group._id,
        email,
        update: {
          $set: {
            name,
            legacyMemberId: member._id ? String(member._id) : null,
            userId: member.userId || (isCreator ? group.createdBy : null),
            role: isCreator ? 'creator' : 'member',
          },
          $setOnInsert: {
            groupId: group._id,
            email,
          },
        },
      });
    }

    if (creator && creatorEmail && EMAIL_REGEX.test(creatorEmail) && !seenEmails.has(creatorEmail)) {
      memberOps.push({
        groupId: group._id,
        email: creatorEmail,
        update: {
          $set: {
            name: creator.fullName || creatorEmail,
            userId: creator._id,
            role: 'creator',
          },
          $setOnInsert: {
            groupId: group._id,
            email: creatorEmail,
            legacyMemberId: null,
          },
        },
      });
    }

    for (const op of memberOps) {
      const res = await GroupMember.updateOne(
        { groupId: op.groupId, email: op.email },
        op.update,
        { upsert: true }
      );
      if (res?.upsertedCount) groupMembersUpserted += res.upsertedCount;
      else if (res?.matchedCount) groupMembersMatched += res.matchedCount;
    }

    const groupMembers = await GroupMember.find({ groupId: group._id }).lean();
    for (const gm of groupMembers) {
      gmLookup.set(`${group._id}|${normalizeEmail(gm.email)}`, gm);
    }
  }

  for (const expense of expenses) {
    if (!expense?._id || !expense?.groupId) continue;
    const seenEmails = new Set();

    for (const split of expense.splits || []) {
      const email = normalizeEmail(split?.email);
      const name = typeof split?.name === 'string' ? split.name.trim() : '';
      const validPaise =
        typeof split?.amountPaise === 'number' &&
        Number.isInteger(split.amountPaise) &&
        split.amountPaise >= 0;

      if (!email || !EMAIL_REGEX.test(email) || !name || !validPaise || !split?.memberId) {
        skippedInvalidSplits.push({
          expenseId: String(expense._id),
          reason:
            !email || !EMAIL_REGEX.test(email)
              ? 'invalid_email'
              : !name
                ? 'missing_name'
                : !split?.memberId
                  ? 'missing_member_id'
                  : 'invalid_amount_paise',
        });
        continue;
      }
      if (seenEmails.has(email)) continue;
      seenEmails.add(email);

      const gm = gmLookup.get(`${expense.groupId}|${email}`);
      const res = await Split.updateOne(
        { expenseId: expense._id, email },
        {
          $set: {
            groupId: expense.groupId,
            groupMemberId: gm?._id || null,
            memberId: String(split.memberId),
            userId: gm?.userId || null,
            name,
            amountPaise: split.amountPaise,
            amount: split.amount,
            percentage:
              typeof split.percentage === 'number' && Number.isFinite(split.percentage)
                ? split.percentage
                : null,
          },
          $setOnInsert: {
            expenseId: expense._id,
            email,
          },
        },
        { upsert: true }
      );
      if (res?.upsertedCount) splitsUpserted += res.upsertedCount;
      else if (res?.matchedCount) splitsMatched += res.matchedCount;
    }
  }

  if (ensureIndexes) {
    await Promise.all([
      User.syncIndexes(),
      Group.syncIndexes(),
      GroupMember.syncIndexes(),
      Expense.syncIndexes(),
      Split.syncIndexes(),
      Settlement.syncIndexes(),
    ]);
  }

  return {
    duplicateReport,
    groupsProcessed: groups.length,
    expensesProcessed: expenses.length,
    groupMembersUpserted,
    groupMembersMatched,
    splitsUpserted,
    splitsMatched,
    skippedInvalidMembers,
    skippedInvalidSplits,
  };
}

async function runCli() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });

  const connected = await connectDatabase();
  if (!connected) {
    console.error(
      'Cannot run syncNormalizedCollections without a live MongoDB connection.'
    );
    process.exitCode = 1;
    return;
  }

  try {
    const summary = await syncNormalizedCollections({ ensureIndexes: true });
    console.log('Normalized collections sync completed:', summary);
  } finally {
    await mongoose.disconnect();
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  runCli();
}
