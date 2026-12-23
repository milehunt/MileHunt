import crypto from 'node:crypto';
import { getEnv } from './env.js';

export const PHONE_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const PHONE_OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const PHONE_OTP_MAX_ATTEMPTS = 5;

interface StoredPhoneOtp {
  codeHash: string;
  expiresAt: number;
  createdAt: number;
  attempts: number;
}

const otpStore = new Map<string, StoredPhoneOtp>();

function makeKey(userId: string, phoneNumber: string): string {
  return `${userId}:${phoneNumber}`;
}

function hashCode(userId: string, phoneNumber: string, code: string): string {
  const env = getEnv();
  return crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update(`phone:${userId}:${phoneNumber}:${code}`)
    .digest('hex');
}

function cleanupExpired(now: number): void {
  for (const [key, entry] of otpStore.entries()) {
    if (entry.expiresAt <= now) {
      otpStore.delete(key);
    }
  }
}

export function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const stripped =
    digits.length === 12 && digits.startsWith('91')
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith('0')
        ? digits.slice(1)
        : digits;
  if (!/^[6-9]\d{9}$/.test(stripped)) return null;
  return stripped;
}

export function checkPhoneOtpCooldown(
  userId: string,
  phoneNumber: string,
  now = Date.now()
): number {
  const entry = otpStore.get(makeKey(userId, phoneNumber));
  if (!entry) return 0;
  const elapsed = now - entry.createdAt;
  if (elapsed >= PHONE_OTP_RESEND_COOLDOWN_MS) return 0;
  return Math.ceil((PHONE_OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
}

export function createPhoneOtp(
  userId: string,
  phoneNumber: string,
  now = Date.now()
): { code: string; expiresInSeconds: number } {
  cleanupExpired(now);
  const code = crypto.randomInt(100000, 1000000).toString();
  otpStore.set(makeKey(userId, phoneNumber), {
    codeHash: hashCode(userId, phoneNumber, code),
    expiresAt: now + PHONE_OTP_TTL_MS,
    createdAt: now,
    attempts: 0,
  });
  return { code, expiresInSeconds: Math.floor(PHONE_OTP_TTL_MS / 1000) };
}

export type VerifyPhoneOtpResult =
  | { ok: true }
  | { ok: false; code: 'OTP_NOT_FOUND' | 'OTP_EXPIRED' | 'OTP_LOCKED' | 'OTP_INVALID'; message: string };

export function verifyAndConsumePhoneOtp(
  userId: string,
  phoneNumber: string,
  code: string,
  now = Date.now()
): VerifyPhoneOtpResult {
  const key = makeKey(userId, phoneNumber);
  const entry = otpStore.get(key);
  if (!entry) {
    return {
      ok: false,
      code: 'OTP_NOT_FOUND',
      message: 'No active OTP found for this number. Please request a new OTP.',
    };
  }
  if (entry.expiresAt <= now) {
    otpStore.delete(key);
    return {
      ok: false,
      code: 'OTP_EXPIRED',
      message: 'This OTP has expired. Please request a new one.',
    };
  }
  if (entry.attempts >= PHONE_OTP_MAX_ATTEMPTS) {
    otpStore.delete(key);
    return {
      ok: false,
      code: 'OTP_LOCKED',
      message: 'Too many wrong attempts. Please request a new OTP.',
    };
  }

  const computed = Buffer.from(hashCode(userId, phoneNumber, code), 'hex');
  const expected = Buffer.from(entry.codeHash, 'hex');
  const matched =
    computed.length === expected.length &&
    crypto.timingSafeEqual(computed, expected);

  if (!matched) {
    entry.attempts += 1;
    if (entry.attempts >= PHONE_OTP_MAX_ATTEMPTS) {
      otpStore.delete(key);
      return {
        ok: false,
        code: 'OTP_LOCKED',
        message: 'Too many wrong attempts. Please request a new OTP.',
      };
    }
    const remaining = PHONE_OTP_MAX_ATTEMPTS - entry.attempts;
    return {
      ok: false,
      code: 'OTP_INVALID',
      message: `Invalid OTP. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} left.`,
    };
  }

  otpStore.delete(key);
  return { ok: true };
}

export function deletePhoneOtp(userId: string, phoneNumber: string): void {
  otpStore.delete(makeKey(userId, phoneNumber));
}

export function clearPhoneOtpStore(): void {
  otpStore.clear();
}
