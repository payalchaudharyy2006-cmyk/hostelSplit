import { Expense } from '../models/Expense.js';
import { Group } from '../models/Group.js';
import { Settlement } from '../models/Settlement.js';
import { fromPaise, normalizeEmail } from '../utils/money.js';

/**
 * Greedy minimum-cash-flow settlement optimizer using integer paise.
 *
 * At each step, matches the largest debtor (most negative balance) with the
 * largest creditor (most positive balance), transferring min(debt, credit).
 * Guarantees:
 * - Zero floating-point drift (all arithmetic is integer paise)
 * - Total debtor payments === total creditor receipts
 * - At most (activeParticipants - 1) transactions
 * - Deterministic ordering via email tie-breaking
 */
export function optimizeSettlementsGreedy(memberBalances = []) {
  const creditors = [];
  const debtors = [];

  for (const member of memberBalances) {
    const net = Math.round(Number(member.netBalancePaise || 0));
    if (net > 0) {
      creditors.push({
        memberId: String(member.memberId || member.email),
        name: member.name || member.email,
        email: normalizeEmail(member.email),
        remainingPaise: net,
      });
    } else if (net < 0) {
      debtors.push({
        memberId: String(member.memberId || member.email),
        name: member.name || member.email,
        email: normalizeEmail(member.email),
        remainingPaise: Math.abs(net),
      });
    }
  }

  const sortDesc = (a, b) => {
    if (b.remainingPaise !== a.remainingPaise) {
      return b.remainingPaise - a.remainingPaise;
    }
    return a.email.localeCompare(b.email);
  };

  creditors.sort(sortDesc);
  debtors.sort(sortDesc);

  const naiveTransactionCount =
    creditors.length > 0 && debtors.length > 0
      ? creditors.length * debtors.length
      : 0;

  const transactions = [];
  let totalSettledPaise = 0;

  while (creditors.length > 0 && debtors.length > 0) {
    // Re-pick the true maximum creditor and debtor after each transfer
    creditors.sort(sortDesc);
    debtors.sort(sortDesc);

    const creditor = creditors[0];
    const debtor = debtors[0];
    const transferPaise = Math.min(
      debtor.remainingPaise,
      creditor.remainingPaise
    );

    if (transferPaise <= 0) break;

    transactions.push({
      id: `${debtor.email}->${creditor.email}`,
      fromMemberId: debtor.memberId,
      fromName: debtor.name,
      fromEmail: debtor.email,
      toMemberId: creditor.memberId,
      toName: creditor.name,
      toEmail: creditor.email,
      amountPaise: transferPaise,
      amount: fromPaise(transferPaise),
    });

    totalSettledPaise += transferPaise;
    debtor.remainingPaise -= transferPaise;
    creditor.remainingPaise -= transferPaise;

    if (debtor.remainingPaise === 0) debtors.shift();
    if (creditor.remainingPaise === 0) creditors.shift();
  }

  return {
    transactions,
    totalSettledPaise,
    totalSettled: fromPaise(totalSettledPaise),
    transactionCount: transactions.length,
    naiveTransactionCount,
  };
}

/**
 * Computes exact per-member balances (totalPaid, totalShare, settlements,
 * netBalance) independently for a single group, identifies creditors/debtors/
 * settled members, and generates the greedy optimized settlement plan.
 */
export async function computeGroupBalanceSnapshot(group) {
  const groupId = group._id;
  const [expenses, completedSettlements] = await Promise.all([
    Expense.find({ groupId: { $in: [groupId] } }).lean(),
    Settlement.find({
      groupId: { $in: [groupId] },
      status: 'completed',
    }).lean(),
  ]);

  const memberMap = new Map();

  const ensureMember = (emailRaw, fallback = {}) => {
    const email = normalizeEmail(emailRaw);
    if (!email) return null;
    if (!memberMap.has(email)) {
      memberMap.set(email, {
        memberId: String(fallback.memberId || fallback._id || email),
        name: fallback.name || email,
        email,
        isFormer: Boolean(fallback.isFormer),
        totalPaidPaise: 0,
        totalSharePaise: 0,
        settlementPaidPaise: 0,
        settlementReceivedPaise: 0,
      });
    }
    return memberMap.get(email);
  };

  for (const member of group.members || []) {
    ensureMember(member.email, {
      _id: member._id,
      name: member.name,
      isFormer: false,
    });
  }

  let totalExpensesPaise = 0;

  for (const expense of expenses) {
    totalExpensesPaise += Math.round(Number(expense.amountPaise || 0));

    const payer = ensureMember(expense.paidBy?.email, {
      memberId: expense.paidBy?.memberId,
      name: expense.paidBy?.name,
      isFormer: true,
    });
    if (payer) {
      payer.totalPaidPaise += Math.round(Number(expense.amountPaise || 0));
    }

    for (const split of expense.splits || []) {
      const participant = ensureMember(split.email, {
        memberId: split.memberId,
        name: split.name,
        isFormer: true,
      });
      if (participant) {
        participant.totalSharePaise += Math.round(
          Number(split.amountPaise || 0)
        );
      }
    }
  }

  let totalCompletedSettlementsPaise = 0;

  for (const settlement of completedSettlements) {
    const amountPaise = Math.round(Number(settlement.amountPaise || 0));
    totalCompletedSettlementsPaise += amountPaise;

    const from = ensureMember(settlement.fromEmail, {
      name: settlement.fromName,
      isFormer: true,
    });
    const to = ensureMember(settlement.toEmail, {
      name: settlement.toName,
      isFormer: true,
    });

    if (from) from.settlementPaidPaise += amountPaise;
    if (to) to.settlementReceivedPaise += amountPaise;
  }

  let totalPaidPaise = 0;
  let totalSharePaise = 0;
  let totalCreditorPaise = 0;
  let totalDebtorPaise = 0;

  const memberBalances = Array.from(memberMap.values()).map((entry) => {
    const expenseNetPaise = entry.totalPaidPaise - entry.totalSharePaise;
    const settlementAdjustmentPaise =
      entry.settlementPaidPaise - entry.settlementReceivedPaise;
    const netBalancePaise = expenseNetPaise + settlementAdjustmentPaise;

    totalPaidPaise += entry.totalPaidPaise;
    totalSharePaise += entry.totalSharePaise;

    let status = 'settled';
    if (netBalancePaise > 0) {
      status = 'creditor';
      totalCreditorPaise += netBalancePaise;
    } else if (netBalancePaise < 0) {
      status = 'debtor';
      totalDebtorPaise += Math.abs(netBalancePaise);
    }

    return {
      memberId: entry.memberId,
      name: entry.name,
      email: entry.email,
      isFormer: entry.isFormer,
      totalPaidPaise: entry.totalPaidPaise,
      totalPaid: fromPaise(entry.totalPaidPaise),
      totalSharePaise: entry.totalSharePaise,
      totalShare: fromPaise(entry.totalSharePaise),
      settlementPaidPaise: entry.settlementPaidPaise,
      settlementPaid: fromPaise(entry.settlementPaidPaise),
      settlementReceivedPaise: entry.settlementReceivedPaise,
      settlementReceived: fromPaise(entry.settlementReceivedPaise),
      expenseNetPaise,
      expenseNet: fromPaise(expenseNetPaise),
      netBalancePaise,
      netBalance: fromPaise(netBalancePaise),
      status,
    };
  });

  memberBalances.sort((a, b) => {
    if (b.netBalancePaise !== a.netBalancePaise) {
      return b.netBalancePaise - a.netBalancePaise;
    }
    return a.name.localeCompare(b.name);
  });

  const creditors = memberBalances.filter((m) => m.status === 'creditor');
  const debtors = memberBalances.filter((m) => m.status === 'debtor');
  const settledMembers = memberBalances.filter((m) => m.status === 'settled');

  const settlementPlan = optimizeSettlementsGreedy(memberBalances);

  return {
    group: {
      id: String(group._id),
      name: group.name,
      category: group.category,
      membersCount: (group.members || []).length,
    },
    memberBalances,
    creditors,
    debtors,
    settledMembers,
    settlementPlan,
    expenseCount: expenses.length,
    completedSettlementCount: completedSettlements.length,
    summary: {
      totalExpensesPaise,
      totalExpenses: fromPaise(totalExpensesPaise),
      totalPaidPaise,
      totalPaid: fromPaise(totalPaidPaise),
      totalSharePaise,
      totalShare: fromPaise(totalSharePaise),
      totalCompletedSettlementsPaise,
      totalCompletedSettlements: fromPaise(totalCompletedSettlementsPaise),
      totalCreditorPaise,
      totalCreditor: fromPaise(totalCreditorPaise),
      totalDebtorPaise,
      totalDebtor: fromPaise(totalDebtorPaise),
      isBalanced: totalCreditorPaise === totalDebtorPaise,
      isSettled:
        totalCreditorPaise === 0 &&
        totalDebtorPaise === 0 &&
        settlementPlan.transactionCount === 0,
    },
  };
}

/**
 * Computes exact pairwise amount (in integer paise) that `fromEmail` currently
 * owes `toEmail` within a single group from expenses and completed settlements.
 * Returns >0 if `fromEmail` owes `toEmail`, else 0.
 */
export async function computePairwiseOwedPaise(groupId, fromEmail, toEmail) {
  const from = normalizeEmail(fromEmail);
  const to = normalizeEmail(toEmail);
  if (!from || !to || from === to) return 0;

  const [expenses, completedSettlements] = await Promise.all([
    Expense.find({ groupId: { $in: [groupId] } }).lean(),
    Settlement.find({
      groupId: { $in: [groupId] },
      status: 'completed',
    }).lean(),
  ]);

  let owedPaise = 0;

  for (const expense of expenses) {
    const payer = normalizeEmail(expense.paidBy?.email);
    if (payer === to) {
      const sp = (expense.splits || []).find((s) => normalizeEmail(s.email) === from);
      if (sp) owedPaise += Math.round(Number(sp.amountPaise || 0));
    } else if (payer === from) {
      const sp = (expense.splits || []).find((s) => normalizeEmail(s.email) === to);
      if (sp) owedPaise -= Math.round(Number(sp.amountPaise || 0));
    }
  }

  for (const settlement of completedSettlements) {
    const sFrom = normalizeEmail(settlement.fromEmail);
    const sTo = normalizeEmail(settlement.toEmail);
    const amt = Math.round(Number(settlement.amountPaise || 0));
    if (sFrom === from && sTo === to) owedPaise -= amt;
    else if (sFrom === to && sTo === from) owedPaise += amt;
  }

  return Math.max(0, owedPaise);
}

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
