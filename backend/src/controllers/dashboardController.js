import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { computeUserBalances } from '../services/balanceService.js';
import {
  formatCurrency,
  formatDisplayDate,
  fromPaise,
  getInitials,
  normalizeEmail,
} from '../utils/money.js';

export async function getDashboardSummary(req, res) {
  const userEmail = normalizeEmail(req.user.email);
  const { groups, balances, groupNetPaise, summary } =
    await computeUserBalances(req.user);

  const groupIds = groups.map((group) => group._id);
  const [recentExpenses, allSettlements] = groupIds.length
    ? await Promise.all([
        Expense.find({ groupId: { $in: groupIds } })
          .sort({ date: -1, createdAt: -1 })
          .limit(5)
          .lean(),
        Settlement.find({ groupId: { $in: groupIds } })
          .select('status amountPaise')
          .lean(),
      ])
    : [[], []];

  const pendingSettlements = allSettlements.filter(
    (item) => item.status === 'pending'
  );
  const completedSettlements = allSettlements.filter(
    (item) => item.status === 'completed'
  );
  const totalToSettlePaise = pendingSettlements.reduce(
    (sum, item) => sum + item.amountPaise,
    0
  );
  const settlementSummary = {
    pendingCount: pendingSettlements.length,
    completedCount: completedSettlements.length,
    totalToSettlePaise,
    totalToSettle: fromPaise(totalToSettlePaise),
  };

  const netPrefix =
    summary.netBalancePaise > 0
      ? '+'
      : summary.netBalancePaise < 0
        ? '-'
        : '';

  const summaryStats = [
    {
      id: 'total-balance',
      label: 'Total Balance',
      value: `${netPrefix}${formatCurrency(Math.abs(summary.netBalance))}`,
      meta: `Overall net balance across ${groups.length} ${
        groups.length === 1 ? 'group' : 'groups'
      }`,
      tone: summary.netBalancePaise >= 0 ? 'success' : 'error',
      icon: 'wallet',
    },
    {
      id: 'you-owe',
      label: 'You Owe',
      value: formatCurrency(summary.youOwe),
      meta: `Across ${
        balances.filter((b) => b.status === 'you-owe').length
      } pending balances`,
      tone: 'error',
      icon: 'owe',
    },
    {
      id: 'you-are-owed',
      label: 'You Are Owed',
      value: formatCurrency(summary.youAreOwed),
      meta: `From ${
        balances.filter((b) => b.status === 'owes-you').length
      } roommates`,
      tone: 'primary',
      icon: 'owed',
    },
  ];

  const recentActivity = recentExpenses.map((expense) => {
    const isPaidByUser = normalizeEmail(expense.paidBy?.email) === userEmail;
    const userSplit = (expense.splits || []).find(
      (split) => normalizeEmail(split.email) === userEmail
    );

    let shareLabel = `${(expense.splits || []).length} members split`;
    let shareTone = 'owed';
    if (isPaidByUser) {
      const othersOwe = Math.max(
        0,
        expense.amountPaise - (userSplit?.amountPaise || 0)
      );
      shareLabel =
        othersOwe > 0
          ? `You get ${formatCurrency(fromPaise(othersOwe))}`
          : 'Paid for yourself';
    } else if (userSplit && userSplit.amountPaise > 0) {
      shareLabel = `You owe ${formatCurrency(fromPaise(userSplit.amountPaise))}`;
      shareTone = 'owe';
    }

    return {
      id: String(expense._id),
      title: expense.description,
      paidBy: isPaidByUser ? 'Paid by you' : `Paid by ${expense.paidBy?.name}`,
      groupId: String(expense.groupId),
      groupName: expense.groupName,
      date: formatDisplayDate(expense.date),
      amount: formatCurrency(expense.amount),
      shareLabel,
      shareTone,
    };
  });

  const formattedGroups = groups
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((group) => {
      const netPaise = groupNetPaise.get(String(group._id)) || 0;
      const prefix = netPaise > 0 ? '+' : netPaise < 0 ? '-' : '';
      return {
        id: String(group._id),
        name: group.name,
        initials: group.initials || getInitials(group.name),
        category: group.category,
        description: group.description || '',
        membersCount: (group.members || []).length,
        netBalance: `${prefix}${formatCurrency(Math.abs(fromPaise(netPaise)))}`,
        balanceTone:
          netPaise > 0 ? 'positive' : netPaise < 0 ? 'negative' : 'settled',
      };
    });

  res.status(200).json({
    status: 'success',
    summaryStats,
    recentActivity,
    groups: formattedGroups,
    settlementSummary,
  });
}
