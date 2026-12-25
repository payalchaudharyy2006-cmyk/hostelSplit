import cors from 'cors';
import express from 'express';
import { getDbState } from './config/db.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import balanceRoutes from './routes/balanceRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import groupRoutes from './routes/groupRoutes.js';
import settlementRoutes from './routes/settlementRoutes.js';

import { AppError } from './utils/AppError.js';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://hostelsplit-frontend-sandy.vercel.app',
];

function parseAllowedOrigins() {
  const configured = process.env.CLIENT_URL || 'http://localhost:5173';
  const origins = new Set(DEFAULT_ALLOWED_ORIGINS);

  for (const origin of configured.split(',')) {
    const normalized = origin.trim().replace(/\/+$/, '');
    if (normalized) {
      origins.add(normalized);
    }
  }

  return origins;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowedOrigins = parseAllowedOrigins();
  const corsMiddleware = cors({
    origin(origin, callback) {
      // Allow non-browser requests (e.g., Render health checks, server probes)
      if (!origin) return callback(null, true);
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      return callback(new AppError('Origin not allowed by CORS policy.', 403));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 204,
  });

  app.use(corsMiddleware);
  app.options(/.*/, corsMiddleware);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'hostelsplit-backend',
      database: getDbState(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/groups', groupRoutes);
  app.use('/api/expenses', expenseRoutes);
  app.use('/api/balances', balanceRoutes);
  app.use('/api/settlements', settlementRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
