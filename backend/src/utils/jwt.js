import jwt from 'jsonwebtoken';
import { AppError } from './AppError.js';

const PLACEHOLDER_SECRETS = new Set([
  'replace-with-a-long-random-secret',
  '<replace-with-a-long-random-secret>',
]);

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || PLACEHOLDER_SECRETS.has(secret)) {
    throw new AppError(
      'JWT_SECRET is not configured. Set a strong secret in backend/.env.',
      500
    );
  }
  return secret;
}

export function signToken(userId) {
  return jwt.sign({ id: userId }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
}
