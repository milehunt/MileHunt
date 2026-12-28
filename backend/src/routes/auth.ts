import { Router } from 'express';
import { z } from 'zod';
import {
  clearSessionCookie,
  generateEmailOtp,
  generateResetToken,
  hashPassword,
  hashResetToken,
  OTP_HOURLY_LIMIT,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  setSessionCookie,
  signSessionToken,
  verifyEmailOtpHash,
  verifyPassword,
} from '../lib/auth.js';
import { sendEmail } from '../lib/email.js';
import { buildApprovalRequestedEmail } from '../lib/emailTemplates.js';
import { validateCompanyEmail } from '../lib/emailValidation.js';
import { getEnv } from '../lib/env.js';
import { prisma } from '../lib/prisma.js';
import { serializeUser } from '../lib/serializers.js';
import { sendOtpEmail } from '../lib/resend.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  createAuthRateLimiter,
  type AuthRateLimitOptions,
} from '../middleware/rateLimit.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';
const FORGOT_PASSWORD_GENERIC_MESSAGE =
  'If an account exists for that email, a password reset link has been sent.';
const OTP_RESEND_COOLDOWN_SECONDS = Math.floor(OTP_RESEND_COOLDOWN_MS / 1000);

const INDIA_STATES = [
  'Andaman & Nicobar', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

const optionalWebsiteSchema = z
  .string()
  .trim()
  .max(300)
  .optional()
  .default('')
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Company website must be a valid http(s) URL' }
  );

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
  state: z.string().trim().max(100).optional().default('').refine(
    (value) => !value || INDIA_STATES.includes(value),
    'Please select a valid Indian state or union territory'
  ),
  companyName: z.string().trim().max(140).optional().default(''),
  companyWebsite: optionalWebsiteSchema,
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
  rememberMe: z.boolean().optional().default(true),
});

const verifyOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

const resendOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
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

async function assertOtpSendAllowed(userId: string): Promise<void> {
  const now = Date.now();
  const oneHourAgo = new Date(now - 60 * 60 * 1000);

  const [latest, hourlyCount] = await Promise.all([
    prisma.emailOtp.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    }),
    prisma.emailOtp.count({
      where: { userId, createdAt: { gte: oneHourAgo } },
    }),
  ]);

  if (latest) {
    const elapsedMs = now - latest.createdAt.getTime();
    if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000
      );
      throw new AppError(
        429,
        'OTP_RESEND_COOLDOWN',
        `Please wait ${retryAfterSeconds}s before requesting another code.`,
        { retryAfterSeconds }
      );
    }
  }

  if (hourlyCount >= OTP_HOURLY_LIMIT) {
    throw new AppError(
      429,
      'OTP_HOURLY_LIMIT',
      'Too many verification codes requested. Please try again in an hour.'
    );
  }
}

async function issueAndSendOtp(user: {
  id: string;
  name: string;
  email: string;
}): Promise<void> {
  const { code, codeHash, expiresAt } = generateEmailOtp(user.id);
  const now = new Date();

  await prisma.emailOtp.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: now },
  });

  const otpRecord = await prisma.emailOtp.create({
    data: {
      userId: user.id,
      codeHash,
      expiresAt,
    },
    select: { id: true },
  });

  try {
    await sendOtpEmail({
      to: user.email,
      name: user.name,
      code,
    });
  } catch (err) {
    // Delete the unsent OTP record so a failed Resend call does not lock the user
    await prisma.emailOtp.delete({ where: { id: otpRecord.id } }).catch(() => {});
    throw err;
  }
}

export function createAuthRouter(rateLimitOptions?: AuthRateLimitOptions) {
  const router = Router();
  const registerLimiter = createAuthRateLimiter(rateLimitOptions);
  const loginLimiter = createAuthRateLimiter(rateLimitOptions);
  const verifyOtpLimiter = createAuthRateLimiter(rateLimitOptions);
  const resendOtpLimiter = createAuthRateLimiter(rateLimitOptions);
  const forgotLimiter = createAuthRateLimiter(rateLimitOptions);
  const resetLimiter = createAuthRateLimiter(rateLimitOptions);

  router.post('/register', registerLimiter, async (req, res, next) => {
    try {
      const parsed = registerSchema.parse(req.body);

      if (parsed.role === 'recruiter') {
        if (parsed.companyName.length < 2) {
          throw new AppError(
            400,
            'COMPANY_NAME_REQUIRED',
            'Company name must be at least 2 characters for recruiter accounts'
          );
        }
        const companyCheck = validateCompanyEmail(parsed.email);
        if (!companyCheck.valid) {
          throw new AppError(
            400,
            'INVALID_EMAIL',
            companyCheck.message ?? 'Please enter a valid email address.'
          );
        }
      }

      const existing = await prisma.user.findUnique({
        where: { email: parsed.email },
        select: { id: true, emailVerified: true, status: true },
      });

      if (existing && existing.emailVerified) {
        throw new AppError(
          409,
          'EMAIL_TAKEN',
          'An account with this email already exists'
        );
      }

      if (existing && !existing.emailVerified) {
        if (existing.status === 'Suspended') {
          throw new AppError(
            403,
            'ACCOUNT_SUSPENDED',
            'Your account has been suspended'
          );
        }
        await assertOtpSendAllowed(existing.id);
      }

      const passwordHash = await hashPassword(parsed.password);
      const initialApprovalStatus =
        parsed.role === 'recruiter' ? 'pending_email' : 'approved';
      const user = existing
        ? await prisma.user.update({
            where: { id: existing.id },
            data: {
              name: parsed.name,
              passwordHash,
              role: parsed.role,
              state: parsed.state,
              emailVerified: false,
              approvalStatus: initialApprovalStatus,
              companyName:
                parsed.role === 'recruiter' ? parsed.companyName : '',
              companyWebsite:
                parsed.role === 'recruiter' ? parsed.companyWebsite : '',
              rejectionReason: '',
            },
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              companyName: true,
            },
          })
        : await prisma.user.create({
            data: {
              name: parsed.name,
              email: parsed.email,
              passwordHash,
              role: parsed.role,
              state: parsed.state,
              status: 'Active',
              verified: false,
              emailVerified: false,
              approvalStatus: initialApprovalStatus,
              companyName:
                parsed.role === 'recruiter' ? parsed.companyName : '',
              companyWebsite:
                parsed.role === 'recruiter' ? parsed.companyWebsite : '',
              joinedAt: formatJoinedDate(),
            },
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              companyName: true,
            },
          });

      await issueAndSendOtp(user);

      // Do NOT log in or set session cookie until email OTP is verified
      res.status(201).json({
        requiresVerification: true,
        role: user.role,
        email: user.email,
        companyName: user.companyName,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        message: 'We sent a 6-digit verification code to your email.',
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/verify-otp', verifyOtpLimiter, async (req, res, next) => {
    try {
      const { email, code } = verifyOtpSchema.parse(req.body);

      const user = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          verified: true,
          avatarUrl: true,
          status: true,
          emailVerified: true,
          approvalStatus: true,
          companyName: true,
          tokenVersion: true,
        },
      });

      if (!user) {
        throw new AppError(
          400,
          'INVALID_OTP',
          'Invalid or expired verification code'
        );
      }

      if (user.status === 'Suspended') {
        throw new AppError(
          403,
          'ACCOUNT_SUSPENDED',
          'Your account has been suspended'
        );
      }

      if (user.emailVerified) {
        throw new AppError(
          400,
          'ALREADY_VERIFIED',
          'This email is already verified. Please log in.'
        );
      }

      const otp = await prisma.emailOtp.findFirst({
        where: { userId: user.id, usedAt: null },
        orderBy: { createdAt: 'desc' },
      });

      if (!otp || otp.expiresAt.getTime() < Date.now()) {
        throw new AppError(
          400,
          'OTP_EXPIRED',
          'Verification code expired. Please request a new code.'
        );
      }

      if (otp.lockedAt !== null || otp.attempts >= OTP_MAX_ATTEMPTS) {
        throw new AppError(
          429,
          'OTP_LOCKED',
          'Too many wrong attempts. Please request a new code.'
        );
      }

      const matched = verifyEmailOtpHash(user.id, code, otp.codeHash);
      if (!matched) {
        const nextAttempts = otp.attempts + 1;
        const locked = nextAttempts >= OTP_MAX_ATTEMPTS;
        await prisma.emailOtp.update({
          where: { id: otp.id },
          data: {
            attempts: nextAttempts,
            ...(locked ? { lockedAt: new Date() } : {}),
          },
        });
        if (locked) {
          throw new AppError(
            429,
            'OTP_LOCKED',
            'Too many wrong attempts. Please request a new code.'
          );
        }
        const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
        throw new AppError(
          400,
          'INVALID_OTP',
          `Incorrect code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} left.`
        );
      }

      const now = new Date();
      const isRecruiter = user.role === 'recruiter';
      await prisma.$transaction([
        prisma.emailOtp.update({
          where: { id: otp.id },
          data: { usedAt: now },
        }),
        prisma.emailOtp.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: now },
        }),
        prisma.user.update({
          where: { id: user.id },
          data: {
            emailVerified: true,
            ...(isRecruiter
              ? {
                  approvalStatus: 'pending_approval',
                  requestedAt: now,
                  rejectionReason: '',
                }
              : {}),
          },
        }),
      ]);

      // Recruiters are logged in right after email verification so they can
      // complete at least 80% of their profile before admin approval.
      // Job posting remains blocked until the admin approves their account.
      if (isRecruiter) {
        const companyName = user.companyName ?? '';
        const mail = buildApprovalRequestedEmail({
          name: user.name,
          companyName,
          email: user.email,
        });
        try {
          await sendEmail({
            to: user.email,
            subject: mail.subject,
            text: mail.text,
            html: mail.html,
            template: mail.template,
          });
        } catch (err) {
          console.error('Failed to send recruiter approval-requested email:', err);
        }

        const safeRecruiter = serializeUser({
          ...user,
          approvalStatus: 'pending_approval',
        });
        const token = signSessionToken(safeRecruiter, user.tokenVersion ?? 0);
        setSessionCookie(res, token, true);

        res.status(200).json({
          user: safeRecruiter,
          pendingApproval: true,
          email: user.email,
          companyName,
          message:
            'Your email is verified! Please complete at least 80% of your profile so the Admin can verify your account.',
        });
        return;
      }

      const safeUser = serializeUser(user);
      const token = signSessionToken(safeUser, user.tokenVersion ?? 0);
      setSessionCookie(res, token, true);

      res.status(200).json({ user: safeUser });
    } catch (err) {
      next(err);
    }
  });

  router.post('/resend-otp', resendOtpLimiter, async (req, res, next) => {
    try {
      const { email } = resendOtpSchema.parse(req.body);

      const user = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          emailVerified: true,
        },
      });

      if (!user || user.emailVerified || user.status === 'Suspended') {
        res.status(200).json({
          ok: true,
          resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
          message:
            'If an unverified account exists for that email, a new code has been sent.',
        });
        return;
      }

      await assertOtpSendAllowed(user.id);
      await issueAndSendOtp(user);

      res.status(200).json({
        ok: true,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        message: 'A new 6-digit verification code has been sent.',
      });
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
          verified: true,
          avatarUrl: true,
          status: true,
          emailVerified: true,
          approvalStatus: true,
          rejectionReason: true,
          passwordHash: true,
          tokenVersion: true,
          permissions: true,
          isActive: true,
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

      if (user.role === 'employee' && !user.isActive) {
        throw new AppError(403, 'ACCOUNT_DISABLED', 'Your employee account is disabled');
      }

      if (user.emailVerified === false) {
        throw new AppError(
          403,
          'EMAIL_NOT_VERIFIED',
          'Please verify your email address before logging in.',
          { email: user.email }
        );
      }

      if (user.role === 'recruiter') {
        const approval = user.approvalStatus ?? 'approved';
        if (approval === 'pending_email') {
          throw new AppError(
            403,
            'EMAIL_NOT_VERIFIED',
            'Please verify your email address before logging in.',
            { email: user.email }
          );
        }
        if (approval === 'rejected') {
          const reason = user.rejectionReason?.trim();
          throw new AppError(
            403,
            'RECRUITER_REJECTED',
            reason
              ? `Your recruiter account request was rejected: ${reason}`
              : 'Your recruiter account request was rejected by the Admin.',
            { reason: reason ?? '' }
          );
        }
        if (approval === 'suspended') {
          throw new AppError(
            403,
            'ACCOUNT_SUSPENDED',
            'Your account has been suspended'
          );
        }
      }

      const safeUser = serializeUser(user);
      const token = signSessionToken(safeUser, user.tokenVersion ?? 0);
      setSessionCookie(res, token, parsed.rememberMe);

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
        const resetUrl = `${env.FRONTEND_ORIGIN.replace(/\/+$/, '')}/reset-password?token=${rawToken}`;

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
        prisma.emailOtp.updateMany({
          where: { userId: record.userId, usedAt: null },
          data: { usedAt: now },
        }),
        prisma.user.update({
          where: { id: record.userId },
          data: {
            passwordHash,
            emailVerified: true,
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

  // First-time Google OAuth role selection (seeker or recruiter only; never admin/employee)
  router.post('/choose-role', requireAuth, async (req, res, next) => {
    try {
      const schema = z.object({
        role: z.enum(['seeker', 'recruiter']),
      });
      const { role } = schema.parse(req.body);

      const user = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          verified: true,
          avatarUrl: true,
          status: true,
          authProvider: true,
          tokenVersion: true,
          createdAt: true,
        },
      });

      if (!user || user.status === 'Suspended') {
        throw new AppError(403, 'FORBIDDEN', 'Account unavailable.');
      }
      if (user.role === 'admin' || user.role === 'employee') {
        throw new AppError(
          403,
          'FORBIDDEN',
          'This account cannot change roles.'
        );
      }
      const THIRTY_MIN_MS = 30 * 60 * 1000;
      if (
        user.authProvider !== 'google' ||
        Date.now() - user.createdAt.getTime() > THIRTY_MIN_MS
      ) {
        throw new AppError(
          403,
          'ROLE_CHANGE_NOT_ALLOWED',
          'Role can only be selected during first-time Google sign-in.'
        );
      }

      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          role,
          ...(role === 'recruiter' ? { approvalStatus: 'approved' } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          verified: true,
          avatarUrl: true,
          tokenVersion: true,
        },
      });

      const safeUser = {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        verified: updated.verified,
        avatarUrl: updated.avatarUrl,
        permissions: [],
        isActive: true,
      };
      const token = signSessionToken(safeUser, updated.tokenVersion ?? 0);
      setSessionCookie(res, token, true);

      res.status(200).json({ user: safeUser });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
