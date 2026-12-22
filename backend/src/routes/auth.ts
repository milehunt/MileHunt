import { Router } from 'express';
import { z } from 'zod';
import {
  clearSessionCookie,
  generateResetToken,
  hashPassword,
  hashResetToken,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '../lib/auth.js';
import { sendEmail } from '../lib/email.js';
import { getEnv } from '../lib/env.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  createAuthRateLimiter,
  type AuthRateLimitOptions,
} from '../middleware/rateLimit.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';
const FORGOT_PASSWORD_GENERIC_MESSAGE =
  'If an account exists for that email, a password reset link has been sent.';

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

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token').max(256),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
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
  const forgotLimiter = createAuthRateLimiter(rateLimitOptions);
  const resetLimiter = createAuthRateLimiter(rateLimitOptions);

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
          tokenVersion: true,
        },
      });

      const safeUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      };
      const token = signSessionToken(safeUser, user.tokenVersion ?? 0);
      setSessionCookie(res, token);

      res.status(201).json({ user: safeUser });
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
          tokenVersion: true,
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
      const token = signSessionToken(safeUser, user.tokenVersion ?? 0);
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

  // Password reset request: always returns the same response to prevent email enumeration
  router.post('/forgot-password', forgotLimiter, async (req, res, next) => {
    try {
      const { email } = forgotPasswordSchema.parse(req.body);

      const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, name: true, email: true, status: true },
      });

      if (user && user.status === 'Active') {
        const { rawToken, tokenHash, expiresAt } = generateResetToken();

        await prisma.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        });

        await prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
        });

        const env = getEnv();
        const resetUrl = `${env.FRONTEND_ORIGIN.replace(/\/+$/, '')}/#/reset-password?token=${rawToken}`;

        try {
          await sendEmail({
            to: user.email,
            subject: 'Reset your MileHunt password',
            text: [
              `Hi ${user.name},`,
              '',
              'We received a request to reset your MileHunt password.',
              `Reset link (expires in 30 minutes): ${resetUrl}`,
              '',
              'If you did not request this, you can safely ignore this email.',
            ].join('\n'),
          });
        } catch (err) {
          console.error('Failed to send password reset email:', err);
        }
      }

      res.status(200).json({
        ok: true,
        message: FORGOT_PASSWORD_GENERIC_MESSAGE,
      });
    } catch (err) {
      next(err);
    }
  });

  // Password reset confirmation: single-use hashed token + ends all existing sessions
  router.post('/reset-password', resetLimiter, async (req, res, next) => {
    try {
      const { token, password } = resetPasswordSchema.parse(req.body);
      const tokenHash = hashResetToken(token);

      const record = await prisma.passwordResetToken.findUnique({
        where: { tokenHash },
      });

      if (
        !record ||
        record.usedAt !== null ||
        record.expiresAt.getTime() < Date.now()
      ) {
        throw new AppError(
          400,
          'INVALID_OR_EXPIRED_TOKEN',
          'Invalid or expired password reset link.'
        );
      }

      const passwordHash = await hashPassword(password);
      const now = new Date();

      await prisma.$transaction([
        prisma.passwordResetToken.update({
          where: { id: record.id },
          data: { usedAt: now },
        }),
        prisma.passwordResetToken.updateMany({
          where: { userId: record.userId, usedAt: null },
          data: { usedAt: now },
        }),
        prisma.user.update({
          where: { id: record.userId },
          data: {
            passwordHash,
            tokenVersion: { increment: 1 },
          },
        }),
      ]);

      clearSessionCookie(res);
      res.status(200).json({
        ok: true,
        message: 'Password updated. Please log in with your new password.',
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
