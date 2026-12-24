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

export function validateExpenseAmount(amount) {
  if (amount === '' || amount === null || amount === undefined) {
    return 'Total amount is required.';
  }
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    return 'Amount must be greater than zero.';
  }
  return '';
}

export function validateExpenseForm(values, members = [], customShares = {}) {
  const errors = {
    description: validateExpenseDescription(values.description),
    amount: validateExpenseAmount(values.amount),
    groupId: values.groupId ? '' : 'Please select a group.',
    paidBy: values.paidBy ? '' : 'Please select who paid.',
    date: values.date ? '' : 'Please select an expense date.',
    split: '',
  };

  if (values.splitType === 'custom' && !errors.amount && members.length > 0) {
    const totalPaise = toPaise(values.amount);
    let allocatedPaise = 0;

    for (const member of members) {
      const raw = customShares[member.id];
      if (raw !== '' && raw !== undefined) {
        const num = Number(raw);
        if (!Number.isFinite(num) || num < 0) {
          errors.split = 'Individual shares must be valid non-negative numbers.';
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
          ? `Custom shares are short by ₹${diffFormatted}. Shares must add up to the total amount.`
          : `Custom shares exceed the total by ₹${diffFormatted}. Shares must add up to the total amount.`;
    }
  }

  return errors;
}
