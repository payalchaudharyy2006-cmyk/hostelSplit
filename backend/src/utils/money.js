export function toPaise(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function hasMoreThanTwoDecimals(value, num) {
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

export function fromPaise(paise) {
  return Number((Number(paise || 0) / 100).toFixed(2));
}

export function formatCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  const hasDecimals = Math.round(num * 100) % 100 !== 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function getInitials(name) {
  if (!name) return 'HS';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function calculateEqualShares(totalPaise, members) {
  if (!members.length) return [];
  const safeTotal = Math.max(0, Math.round(totalPaise));
  const basePaise = Math.floor(safeTotal / members.length);
  const remainder = safeTotal - basePaise * members.length;

  return members.map((member, index) => {
    const sharePaise = basePaise + (index < remainder ? 1 : 0);
    return {
      memberId: String(member._id || member.id || member.memberId),
      name: member.name,
      email: member.email.toLowerCase(),
      amountPaise: sharePaise,
      amount: fromPaise(sharePaise),
    };
  });
}

export const PERCENT_SCALE = 10000;
export const PERCENT_TOTAL_SCALED = 100 * PERCENT_SCALE;

export function toScaledPercentage(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return NaN;
  return Math.round(num * PERCENT_SCALE);
}

/**
 * Splits integer paise according to each entry's percentage using the
 * largest-remainder method so shares are fair and sum exactly to totalPaise.
 */
export function calculatePercentageShares(totalPaise, entries) {
  if (!entries.length) return [];
  const safeTotal = Math.max(0, Math.round(totalPaise));

  const computed = entries.map((entry, index) => {
    const pct = Number(entry.percentage);
    const scaledPct = Math.round(pct * PERCENT_SCALE);
    const exactNumerator = safeTotal * scaledPct;
    const basePaise = Math.floor(exactNumerator / PERCENT_TOTAL_SCALED);
    const remainderNumerator = exactNumerator - basePaise * PERCENT_TOTAL_SCALED;

    return {
      index,
      entry,
      pct: Number((scaledPct / PERCENT_SCALE).toFixed(4)),
      basePaise,
      remainderNumerator,
    };
  });

  const totalScaledPct = computed.reduce(
    (sum, item) => sum + Math.round(item.pct * PERCENT_SCALE),
    0
  );
  const allocated = computed.reduce((sum, item) => sum + item.basePaise, 0);
  const remaining =
    totalScaledPct === PERCENT_TOTAL_SCALED ? safeTotal - allocated : 0;

  const byRemainder = [...computed].sort((a, b) => {
    if (b.remainderNumerator !== a.remainderNumerator) {
      return b.remainderNumerator - a.remainderNumerator;
    }
    return a.index - b.index;
  });

  const bonus = new Set();
  for (let i = 0; i < remaining && i < byRemainder.length; i++) {
    bonus.add(byRemainder[i].index);
  }

  return computed.map((item) => {
    const sharePaise = item.basePaise + (bonus.has(item.index) ? 1 : 0);
    const member = item.entry.member || item.entry;
    return {
      memberId: String(member._id || member.id || member.memberId),
      name: member.name,
      email: member.email.toLowerCase(),
      percentage: item.pct,
      amountPaise: sharePaise,
      amount: fromPaise(sharePaise),
    };
  });
}

export function formatDisplayDate(dateInput) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
