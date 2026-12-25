const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email) {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Enter a valid email address (for example, name@example.com).';
  }
  return '';
}

export function validateFullName(fullName) {
  const trimmed = fullName.trim();
  if (!trimmed) {
    return 'Full name is required.';
  }
  if (trimmed.length < 2) {
    return 'Full name must be at least 2 characters long.';
  }
  return '';
}

export function validateLoginPassword(password) {
  if (!password) {
    return 'Password is required.';
  }
  if (password.length < 6) {
    return 'Password must be at least 6 characters long.';
  }
  return '';
}

export function validateSignupPassword(password) {
  if (!password) {
    return 'Password is required.';
  }
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Include at least one letter and one number.';
  }
  return '';
}

export function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) {
    return 'Please confirm your password.';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return '';
}

export function validateLoginForm(values) {
  return {
    email: validateEmail(values.email),
    password: validateLoginPassword(values.password),
  };
}

export function validateSignupForm(values) {
  return {
    fullName: validateFullName(values.fullName),
    email: validateEmail(values.email),
    password: validateSignupPassword(values.password),
    confirmPassword: validateConfirmPassword(values.password, values.confirmPassword),
  };
}

export function hasErrors(errors) {
  return Object.values(errors).some(Boolean);
}

export function getPasswordStrength(password) {
  if (!password) {
    return { score: 0, label: '', level: '' };
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return { score: Math.max(score, 1), label: 'Weak', level: 'weak' };
  }
  if (score <= 2) {
    return { score, label: 'Fair', level: 'medium' };
  }
  if (score === 3) {
    return { score, label: 'Good', level: 'medium' };
  }
  return { score: 4, label: 'Strong', level: 'strong' };
}

export function validateGroupName(name) {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'Group name is required.';
  }
  if (trimmed.length < 2) {
    return 'Group name must be at least 2 characters long.';
  }
  return '';
}

export function validateMemberInput(member, existingMembers = []) {
  const nameError = validateFullName(member.name).replace('Full name', 'Member name');
  const emailError = validateEmail(member.email);

  let duplicateError = '';
  if (!emailError) {
    const normalizedEmail = member.email.trim().toLowerCase();
    const exists = existingMembers.some(
      (item) => item.email.trim().toLowerCase() === normalizedEmail
    );
    if (exists) {
      duplicateError = 'This email is already added to the group.';
    }
  }

  return {
    name: nameError,
    email: emailError || duplicateError,
  };
}

export function validateCreateGroupForm(values, members = []) {
  return {
    name: validateGroupName(values.name),
    members:
      members.length === 0
        ? 'Please add at least one member to create the group.'
        : '',
  };
}

export function toPaise(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export const PERCENT_SCALE = 10000;
export const PERCENT_TOTAL_SCALED = 100 * PERCENT_SCALE;

export function calculateEqualShares(totalAmount, members = []) {
  if (!members.length) return [];
  const totalPaise = Math.max(0, toPaise(totalAmount));
  const basePaise = Math.floor(totalPaise / members.length);
  const remainder = totalPaise - basePaise * members.length;

  return members.map((member, index) => ({
    member,
    amountPaise: basePaise + (index < remainder ? 1 : 0),
    amount: (basePaise + (index < remainder ? 1 : 0)) / 100,
  }));
}

export function calculateEqualPercentages(members = []) {
  if (!members.length) return [];
  const baseBasisPoints = Math.floor(10000 / members.length);
  const remainder = 10000 - baseBasisPoints * members.length;
  return members.map((member, index) => ({
    member,
    percentage: Number(((baseBasisPoints + (index < remainder ? 1 : 0)) / 100).toFixed(2)),
  }));
}

export function calculatePercentageShares(totalAmount, entries = []) {
  if (!entries.length) return [];
  const safeTotal = Math.max(0, toPaise(totalAmount));

  const computed = entries.map((entry, index) => {
    const rawPct = Number(entry.percentage);
    const scaledPct = Number.isFinite(rawPct) && rawPct > 0 ? Math.round(rawPct * PERCENT_SCALE) : 0;
    const exactNumerator = safeTotal * scaledPct;
    const basePaise = Math.floor(exactNumerator / PERCENT_TOTAL_SCALED);
    const remainderNumerator = exactNumerator - basePaise * PERCENT_TOTAL_SCALED;

    return {
      index,
      member: entry.member,
      percentage: scaledPct / PERCENT_SCALE,
      basePaise,
      remainderNumerator,
    };
  });

  const totalScaledPct = computed.reduce(
    (sum, item) => sum + Math.round(item.percentage * PERCENT_SCALE),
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
    const amountPaise = item.basePaise + (bonus.has(item.index) ? 1 : 0);
    return {
      member: item.member,
      percentage: item.percentage,
      amountPaise,
      amount: amountPaise / 100,
    };
  });
}

export function validateExpenseDescription(description) {
  const trimmed = description.trim();
  if (!trimmed) {
    return 'Expense description is required.';
  }
  if (trimmed.length < 2) {
    return 'Description must be at least 2 characters long.';
  }
  return '';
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

export function validateExpenseAmount(amount) {
  if (amount === '' || amount === null || amount === undefined) {
    return 'Total amount is required.';
  }
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    return 'Amount must be greater than zero.';
  }
  if (hasMoreThanTwoDecimals(amount, num)) {
    return 'Amount cannot have more than 2 decimal places.';
  }
  if (toPaise(num) <= 0) {
    return 'Amount must be greater than zero.';
  }
  return '';
}

export function validateExpenseForm(
  values,
  members = [],
  customShares = {},
  selectedMemberIds,
  percentages = {}
) {
  const errors = {
    description: validateExpenseDescription(values.description),
    amount: validateExpenseAmount(values.amount),
    groupId: values.groupId ? '' : 'Please select a group.',
    paidBy: values.paidBy ? '' : 'Please select who paid.',
    date: values.date ? '' : 'Please select an expense date.',
    split: '',
  };

  const selectedSet = Array.isArray(selectedMemberIds)
    ? new Set(selectedMemberIds)
    : new Set(members.map((member) => member.id));
  const participatingMembers = members.filter((member) =>
    selectedSet.has(member.id)
  );

  if (values.groupId && members.length > 0 && participatingMembers.length === 0) {
    errors.split = 'Select at least one member to split this expense.';
    return errors;
  }

  if (values.splitType === 'custom' && !errors.amount && participatingMembers.length > 0) {
    const totalPaise = toPaise(values.amount);
    let allocatedPaise = 0;

    for (const member of participatingMembers) {
      const raw = customShares[member.id];
      if (raw !== '' && raw !== undefined) {
        const num = Number(raw);
        if (!Number.isFinite(num) || num < 0) {
          errors.split = 'Individual shares must be valid non-negative numbers.';
          return errors;
        }
        if (hasMoreThanTwoDecimals(raw, num)) {
          errors.split = 'Individual shares cannot have more than 2 decimal places.';
          return errors;
        }
        allocatedPaise += Math.round(num * 100);
      }
    }

    const diffPaise = totalPaise - allocatedPaise;
    if (diffPaise !== 0) {
      const diffFormatted = Math.abs(diffPaise / 100).toFixed(2);
      errors.split =
        diffPaise > 0
          ? `Exact shares are short by ₹${diffFormatted}. Shares must add up to the total amount.`
          : `Exact shares exceed the total by ₹${diffFormatted}. Shares must add up to the total amount.`;
    }
  }

  if (values.splitType === 'percentage' && participatingMembers.length > 0) {
    let totalScaledPct = 0;

    for (const member of participatingMembers) {
      const raw = percentages[member.id];
      if (raw !== '' && raw !== undefined) {
        const num = Number(raw);
        if (!Number.isFinite(num) || num < 0 || num > 100) {
          errors.split = 'Percentages must be valid numbers between 0% and 100%.';
          return errors;
        }
        totalScaledPct += Math.round(num * PERCENT_SCALE);
      }
    }

    const diffScaled = PERCENT_TOTAL_SCALED - totalScaledPct;
    if (diffScaled !== 0) {
      const diffPct = Math.abs(diffScaled) / PERCENT_SCALE;
      const diffFormatted = Number(diffPct.toFixed(4)).toString();
      errors.split =
        diffScaled > 0
          ? `Percentages are short by ${diffFormatted}%. Percentages must total exactly 100%.`
          : `Percentages exceed 100% by ${diffFormatted}%. Percentages must total exactly 100%.`;
    }
  }

  return errors;
}
