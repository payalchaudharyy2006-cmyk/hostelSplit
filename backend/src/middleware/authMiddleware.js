import { isDbConnected } from '../config/db.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { verifyToken } from '../utils/jwt.js';

export function requireDb(_req, _res, next) {
  if (!isDbConnected()) {
    return next(
      new AppError(
        'Database is not connected. Configure MONGODB_URI in backend/.env and restart the server.',
        503
      )
    );
  }
  return next();
}

export async function protect(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required. Please log in.', 401));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError('Authentication token missing.', 401));
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError('Invalid or expired session token.', 401));
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    return next(new AppError('User account no longer exists.', 401));
  }

  req.user = user;
  return next();
}
