export function toPaise(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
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
      memberId: String(member._id || member.id),
      name: member.name,
      email: member.email.toLowerCase(),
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
