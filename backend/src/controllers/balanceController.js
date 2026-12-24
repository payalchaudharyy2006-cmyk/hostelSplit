import { computeUserBalances } from '../services/balanceService.js';
import { AppError } from '../utils/AppError.js';
import { fromPaise } from '../utils/money.js';
import { findAccessibleGroup } from './groupController.js';

const VALID_STATUSES = new Set(['all', 'you-owe', 'owes-you']);

export async function getBalances(req, res) {
  const statusFilter =
    req.query.status === undefined ? 'all' : req.query.status;

  if (typeof statusFilter !== 'string' || !VALID_STATUSES.has(statusFilter)) {
    throw new AppError(
      'Invalid status filter. Allowed values: all, you-owe, owes-you.',
      400
    );
  }

  let scopedGroupId = null;
  if (req.query.groupId !== undefined) {
    if (typeof req.query.groupId !== 'string' || !req.query.groupId.trim()) {
      throw new AppError('Invalid groupId query parameter.', 400);
    }
    const group = await findAccessibleGroup(req.query.groupId.trim(), req.user);
    scopedGroupId = String(group._id);
  }

  const { balances, summary } = await computeUserBalances(req.user);

  const groupBalances = scopedGroupId
    ? balances.filter((item) => item.groupId === scopedGroupId)
    : balances;

  const computedSummary = scopedGroupId
    ? (() => {
        const youOwePaise = groupBalances
          .filter((item) => item.status === 'you-owe')
          .reduce((sum, item) => sum + item.amountPaise, 0);
        const youAreOwedPaise = groupBalances
          .filter((item) => item.status === 'owes-you')
          .reduce((sum, item) => sum + item.amountPaise, 0);
        const netBalancePaise = youAreOwedPaise - youOwePaise;
        return {
          youOwePaise,
          youAreOwedPaise,
          netBalancePaise,
          youOwe: fromPaise(youOwePaise),
          youAreOwed: fromPaise(youAreOwedPaise),
          netBalance: fromPaise(netBalancePaise),
        };
      })()
    : summary;

  const filtered =
    statusFilter === 'you-owe' || statusFilter === 'owes-you'
      ? groupBalances.filter((item) => item.status === statusFilter)
      : groupBalances;

  res.status(200).json({
    status: 'success',
    results: filtered.length,
    summary: computedSummary,
    balances: filtered,
  });
}
