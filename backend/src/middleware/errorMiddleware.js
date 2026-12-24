import { AppError } from '../utils/AppError.js';

export function notFound(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format for field "${err.path}".`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length
      ? `A record with that ${fields.join(', ')} already exists.`
      : 'Duplicate record already exists.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const fieldErrors = {};
    for (const [key, val] of Object.entries(err.errors || {})) {
      fieldErrors[key] = val.message;
    }
    message = 'Validation failed.';
    details = fieldErrors;
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired.';
  }

  if (statusCode >= 500 && process.env.NODE_ENV === 'production') {
    message = 'Internal server error';
    details = undefined;
  }

  res.status(statusCode).json({
    status: 'error',
    message,
    ...(details ? { details } : {}),
  });
}
