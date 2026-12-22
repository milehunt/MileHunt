import rateLimit from 'express-rate-limit';
import { getEnv } from '../lib/env.js';

export interface AuthRateLimitOptions {
  windowMs?: number;
  max?: number;
}

export function createAuthRateLimiter(options: AuthRateLimitOptions = {}) {
  const env = getEnv();
  return rateLimit({
    windowMs: options.windowMs ?? env.AUTH_RATE_LIMIT_WINDOW_MS,
    max: options.max ?? env.AUTH_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message:
            'Too many authentication attempts. Please try again later.',
        },
      });
    },
  });
}
