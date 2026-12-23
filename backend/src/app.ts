import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getEnv } from './lib/env.js';
import { AppError, errorHandler } from './middleware/errorHandler.js';
import type { AuthRateLimitOptions } from './middleware/rateLimit.js';
import { createAdminRouter } from './routes/admin.js';
import { createApplicationsRouter } from './routes/applications.js';
import { createAuthRouter } from './routes/auth.js';
import { createChatRouter } from './routes/chat.js';
import { createContactRouter } from './routes/contact.js';
import { createJobsRouter } from './routes/jobs.js';
import { createOAuthRouter } from './routes/oauth.js';
import {
  createPaymentsRouter,
  handleRazorpayWebhook,
} from './routes/payments.js';
import { createProfileRouter } from './routes/profile.js';
import { createRecruiterRouter } from './routes/recruiter.js';
import {
  createPublicConfigRouter,
  createReportsRouter,
} from './routes/reports.js';
import { createSavedJobsRouter } from './routes/savedJobs.js';
import { createStatsRouter } from './routes/stats.js';
import { createVerifyPhoneRouter } from './routes/verifyPhone.js';

export interface CreateAppOptions {
  authRateLimit?: AuthRateLimitOptions;
}

export function createApp(options: CreateAppOptions = {}) {
  const env = getEnv();
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || origin === env.FRONTEND_ORIGIN) {
          callback(null, true);
          return;
        }
        callback(
          new AppError(403, 'CORS_FORBIDDEN', 'Origin not allowed by CORS')
        );
      },
      credentials: true,
    })
  );
  // Razorpay webhook MUST receive raw bytes before express.json() parses the body
  app.post(
    '/api/payments/webhook',
    express.raw({ type: 'application/json' }),
    (req, res) => {
      void handleRazorpayWebhook(req, res);
    }
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'milehunt-backend' });
  });

  app.use('/api/auth', createAuthRouter(options.authRateLimit));
  app.use('/api/auth', createOAuthRouter());
  app.use('/api/verify/phone', createVerifyPhoneRouter());
  app.use('/api/chat', createChatRouter());
  app.use('/api/payments', createPaymentsRouter());
  app.use('/api/contact', createContactRouter(options.authRateLimit));
  app.use('/api/stats', createStatsRouter());
  app.use('/api/public', createPublicConfigRouter());
  app.use('/api/jobs', createJobsRouter());
  app.use('/api/saved-jobs', createSavedJobsRouter());
  app.use('/api/applications', createApplicationsRouter());
  app.use('/api/profile', createProfileRouter());
  app.use('/api/recruiter', createRecruiterRouter());
  app.use('/api/reports', createReportsRouter());
  app.use('/api/admin', createAdminRouter());

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
