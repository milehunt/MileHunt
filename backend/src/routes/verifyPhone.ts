import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { sendFast2SmsOtp } from '../lib/fast2sms.js';
import {
  checkPhoneOtpCooldown,
  createPhoneOtp,
  deletePhoneOtp,
  normalizeIndianPhone,
  verifyAndConsumePhoneOtp,
} from '../lib/phoneOtp.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const sendOtpSchema = z.object({
  phone_number: z
    .string()
    .trim()
    .min(1, 'Mobile number is required')
    .max(20, 'Invalid mobile number'),
});

const verifyOtpSchema = z.object({
  phone_number: z
    .string()
    .trim()
    .min(1, 'Mobile number is required')
    .max(20, 'Invalid mobile number'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

export function createVerifyPhoneRouter() {
  const router = Router();

  const smsLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many OTP requests. Please try again later.',
        },
      });
    },
  });

  router.use(requireAuth);

  router.post('/send-otp', smsLimiter, async (req, res, next) => {
    try {
      const parsed = sendOtpSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Invalid mobile number'
        );
      }

      const phone = normalizeIndianPhone(parsed.data.phone_number);
      if (!phone) {
        throw new AppError(
          400,
          'INVALID_PHONE',
          'Please enter a valid 10-digit Indian mobile number.'
        );
      }

      const userId = req.user!.id;
      const waitSeconds = checkPhoneOtpCooldown(userId, phone);
      if (waitSeconds > 0) {
        throw new AppError(
          429,
          'OTP_RESEND_COOLDOWN',
          `Please wait ${waitSeconds}s before requesting another OTP.`,
          { retryAfterSeconds: waitSeconds }
        );
      }

      const { code, expiresInSeconds } = createPhoneOtp(userId, phone);
      try {
        await sendFast2SmsOtp(phone, code);
      } catch (err) {
        // Don't leave a usable un-sent OTP around
        deletePhoneOtp(userId, phone);
        throw err;
      }

      res.json({
        success: true,
        phone_number: phone,
        expiresInSeconds,
        message: 'OTP sent to your mobile number.',
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/verify-otp', smsLimiter, async (req, res, next) => {
    try {
      const parsed = verifyOtpSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Invalid OTP'
        );
      }

      const phone = normalizeIndianPhone(parsed.data.phone_number);
      if (!phone) {
        throw new AppError(
          400,
          'INVALID_PHONE',
          'Please enter a valid 10-digit Indian mobile number.'
        );
      }

      const userId = req.user!.id;
      const check = verifyAndConsumePhoneOtp(userId, phone, parsed.data.otp);
      if (!check.ok) {
        throw new AppError(400, check.code, check.message);
      }

      await prisma.user.update({
        where: { id: userId },
        data: {
          phoneNumber: phone,
          isPhoneVerified: true,
        },
        select: {
          id: true,
          phoneNumber: true,
          isPhoneVerified: true,
        },
      });

      res.json({
        verified: true,
        phone_number: phone,
        is_phone_verified: true,
        message: 'Mobile number verified successfully!',
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
