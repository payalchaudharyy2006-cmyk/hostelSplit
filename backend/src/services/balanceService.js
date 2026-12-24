import { Expense } from '../models/Expense.js';
import { Group } from '../models/Group.js';
import { Settlement } from '../models/Settlement.js';
import { fromPaise, normalizeEmail } from '../utils/money.js';

/**
 * Computes exact pairwise balances relative to the authenticated user
 * using integer paise to avoid floating-point rounding drift.
 */
export async function computeUserBalances(user) {
  const userEmail = normalizeEmail(user.email);
  const groups = await Group.find({
    $or: [{ createdBy: user._id }, { 'members.email': userEmail }],
  }).lean();

  const groupIds = groups.map((group) => group._id);
  const groupMap = new Map(groups.map((group) => [String(group._id), group]));

  if (!groupIds.length) {
    return {
      groups: [],
      balances: [],
      groupNetPaise: new Map(),
      summary: {
        youOwePaise: 0,
        youAreOwedPaise: 0,
        netBalancePaise: 0,
        youOwe: 0,
        youAreOwed: 0,
        netBalance: 0,
      },
    };
  }

  const [expenses, completedSettlements] = await Promise.all([
    Expense.find({ groupId: { $in: groupIds } }).lean(),
    Settlement.find({
      groupId: { $in: groupIds },
      status: 'completed',
    }).lean(),
  ]);

  // Key: `${groupId}|${counterpartyEmail}` -> paise (>0 means they owe user, <0 means user owes them)
  const ledger = new Map();

  const addEntry = (groupId, memberName, memberEmail, deltaPaise) => {
    const email = normalizeEmail(memberEmail);
    if (!email || email === userEmail || deltaPaise === 0) return;

    const key = `${groupId}|${email}`;
    const existing = ledger.get(key);
    if (existing) {
      existing.amountPaise += deltaPaise;
    } else {
      ledger.set(key, {
        groupId: String(groupId),
        groupName: groupMap.get(String(groupId))?.name || 'Group',
        memberName: memberName || email,
        memberEmail: email,
        amountPaise: deltaPaise,
      });
    }
  };

  for (const expense of expenses) {
    const payerEmail = normalizeEmail(expense.paidBy?.email);
    const gid = String(expense.groupId);

    if (payerEmail === userEmail) {
      for (const split of expense.splits || []) {
        addEntry(gid, split.name, split.email, split.amountPaise);
      }
    } else {
      const userSplit = (expense.splits || []).find(
        (split) => normalizeEmail(split.email) === userEmail
      );
      if (userSplit && userSplit.amountPaise > 0) {
        addEntry(gid, expense.paidBy?.name, payerEmail, -userSplit.amountPaise);
      }
    }
  }

  for (const settlement of completedSettlements) {
    const gid = String(settlement.groupId);
    const fromEmail = normalizeEmail(settlement.fromEmail);
    const toEmail = normalizeEmail(settlement.toEmail);

    if (fromEmail === userEmail) {
      addEntry(gid, settlement.toName, toEmail, settlement.amountPaise);
    } else if (toEmail === userEmail) {
      addEntry(gid, settlement.fromName, fromEmail, -settlement.amountPaise);
    }
  }

  const groupNetPaise = new Map();
  const balances = [];
  let youOwePaise = 0;
  let youAreOwedPaise = 0;

  for (const entry of ledger.values()) {
    if (entry.amountPaise === 0) continue;

    const isOwedToUser = entry.amountPaise > 0;
    const absPaise = Math.abs(entry.amountPaise);

    if (isOwedToUser) {
      youAreOwedPaise += absPaise;
    } else {
      youOwePaise += absPaise;
    }

    groupNetPaise.set(
      entry.groupId,
      (groupNetPaise.get(entry.groupId) || 0) + entry.amountPaise
    );

    balances.push({
      id: `${entry.groupId}-${entry.memberEmail}`,
      memberName: entry.memberName,
      memberEmail: entry.memberEmail,
      groupId: entry.groupId,
      groupName: entry.groupName,
      amountPaise: absPaise,
      amount: fromPaise(absPaise),
      status: isOwedToUser ? 'owes-you' : 'you-owe',
    });
  }

  balances.sort((a, b) => b.amountPaise - a.amountPaise);

  const netBalancePaise = youAreOwedPaise - youOwePaise;

  return {
    groups,
    balances,
    groupNetPaise,
    summary: {
      youOwePaise,
      youAreOwedPaise,
      netBalancePaise,
      youOwe: fromPaise(youOwePaise),
      youAreOwed: fromPaise(youAreOwedPaise),
      netBalance: fromPaise(netBalancePaise),
    },
  };
}
