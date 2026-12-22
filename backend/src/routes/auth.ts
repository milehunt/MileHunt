import { Router } from 'express';
import { z } from 'zod';
import {
  clearSessionCookie,
  hashPassword,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '../lib/auth.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  createAuthRateLimiter,
  type AuthRateLimitOptions,
} from '../middleware/rateLimit.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be at most 100 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
  role: z.enum(['seeker', 'recruiter'], {
    errorMap: () => ({
      message: 'Role must be either seeker or recruiter',
    }),
  }),
});

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z
    .string()
    .min(1, 'Password is required')
    .max(128, 'Password must be at most 128 characters'),
});

function formatJoinedDate(date = new Date()): string {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function createAuthRouter(rateLimitOptions?: AuthRateLimitOptions) {
  const router = Router();
  const registerLimiter = createAuthRateLimiter(rateLimitOptions);
  const loginLimiter = createAuthRateLimiter(rateLimitOptions);

  router.post('/register', registerLimiter, async (req, res, next) => {
    try {
      const parsed = registerSchema.parse(req.body);

      const existing = await prisma.user.findUnique({
        where: { email: parsed.email },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(
          409,
          'EMAIL_TAKEN',
          'An account with this email already exists'
        );
      }

      const passwordHash = await hashPassword(parsed.password);
      const user = await prisma.user.create({
        data: {
          name: parsed.name,
          email: parsed.email,
          passwordHash,
          role: parsed.role,
          status: 'Active',
          verified: false,
          joinedAt: formatJoinedDate(),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      });

      const token = signSessionToken(user);
      setSessionCookie(res, token);

      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', loginLimiter, async (req, res, next) => {
    try {
      const parsed = loginSchema.parse(req.body);

      const user = await prisma.user.findUnique({
        where: { email: parsed.email },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          passwordHash: true,
        },
      });

      const passwordValid = await verifyPassword(
        parsed.password,
        user?.passwordHash
      );

      if (!user || !passwordValid) {
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          INVALID_CREDENTIALS_MESSAGE
        );
      }

      if (user.status === 'Suspended') {
        throw new AppError(
          403,
          'ACCOUNT_SUSPENDED',
          'Your account has been suspended'
        );
      }

      const safeUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      };
      const token = signSessionToken(safeUser);
      setSessionCookie(res, token);

      res.status(200).json({ user: safeUser });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', (_req, res) => {
    clearSessionCookie(res);
    res.status(200).json({ ok: true });
  });

  router.get('/me', requireAuth, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  return router;
}
