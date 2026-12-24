import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signToken } from '../utils/jwt.js';
import { EMAIL_REGEX, normalizeEmail } from '../utils/money.js';

export async function signup(req, res) {
  const { fullName, email, password, roomLabel } = req.body || {};

  const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
  const normalizedEmail = normalizeEmail(email);

  if (trimmedName.length < 2) {
    throw new AppError('Full name must be at least 2 characters long.', 400);
  }
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError('Please provide a valid email address.', 400);
  }
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    !/[A-Za-z]/.test(password) ||
    !/\d/.test(password)
  ) {
    throw new AppError(
      'Password must be at least 8 characters and include a letter and a number.',
      400
    );
  }

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const user = await User.create({
    fullName: trimmedName,
    email: normalizedEmail,
    password,
    roomLabel:
      typeof roomLabel === 'string' && roomLabel.trim()
        ? roomLabel.trim()
        : undefined,
  });

  const token = signToken(String(user._id));

  res.status(201).json({
    status: 'success',
    token,
    user: user.toSafeJSON(),
  });
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  const normalizedEmail = normalizeEmail(email);

  if (
    !EMAIL_REGEX.test(normalizedEmail) ||
    typeof password !== 'string' ||
    password.length === 0
  ) {
    throw new AppError('Please provide a valid email and password.', 400);
  }

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(String(user._id));

  res.status(200).json({
    status: 'success',
    token,
    user: user.toSafeJSON(),
  });
}

export async function getMe(req, res) {
  res.status(200).json({
    status: 'success',
    user: req.user.toSafeJSON(),
  });
}
