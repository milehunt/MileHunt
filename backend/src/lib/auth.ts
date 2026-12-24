import crypto from 'node:crypto';
import type { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type { CookieOptions, Response } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { SafeUser } from '../types/express.js';
import { getEnv } from './env.js';

const BCRYPT_ROUNDS = 12;

// Precomputed valid bcrypt hash (cost 12) for an unguessable dummy value to
// equalize login timing when an email address does not exist.
const DUMMY_PASSWORD_HASH =
  '$2b$12$CwTycUXWue0Thq9StjUM0uJ8.6E7N2M5X0p1Q2r3S4t5U6v7W8x9Y';

const VALID_ROLES = new Set<string>(['seeker', 'recruiter', 'admin', 'employee']);

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string | null | undefined
): Promise<boolean> {
  const target = hash || DUMMY_PASSWORD_HASH;
  const matched = await bcrypt.compare(password, target);
  return Boolean(hash) && matched;
}

export function parseDurationToMs(duration: string): number {
  const trimmed = duration.trim();
  const match = /^(\d+)([smhd])?$/i.exec(trimmed);
  if (!match) {
    throw new Error(`Invalid JWT_EXPIRES_IN duration: "${duration}"`);
  }
  const value = Number(match[1]);
  const unit = (match[2] || 's').toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * multipliers[unit];
}

export interface SessionPayload {
  sub: string;
  role: UserRole;
  ver: number;
}

export function generateResetToken(): {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
  return { rawToken, tokenHash, expiresAt };
}

export function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const OTP_HOURLY_LIMIT = 5;

export function generateEmailOtp(userId: string): {
  code: string;
  codeHash: string;
  expiresAt: Date;
} {
  const code = crypto.randomInt(100000, 1000000).toString();
  const codeHash = hashEmailOtp(userId, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);
  return { code, codeHash, expiresAt };
}

export function hashEmailOtp(userId: string, code: string): string {
  const env = getEnv();
  return crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update(`${userId}:${code}`)
    .digest('hex');
}

export function verifyEmailOtpHash(
  userId: string,
  code: string,
  expectedHash: string
): boolean {
  const computed = Buffer.from(hashEmailOtp(userId, code), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function signSessionToken(user: SafeUser, tokenVersion = 0): string {
  const env = getEnv();
  const payload: SessionPayload = {
    sub: user.id,
    role: user.role,
    ver: tokenVersion,
  };
  const expiresIn = Math.floor(parseDurationToMs(env.JWT_EXPIRES_IN) / 1000);
  const options: SignOptions = { expiresIn };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifySessionToken(token: string): SessionPayload {
  const env = getEnv();
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (
    !decoded ||
    typeof decoded !== 'object' ||
    typeof (decoded as { sub?: unknown }).sub !== 'string' ||
    typeof (decoded as { role?: unknown }).role !== 'string' ||
    typeof (decoded as { ver?: unknown }).ver !== 'number' ||
    !VALID_ROLES.has((decoded as { role: string }).role)
  ) {
    throw new Error('Invalid session token payload');
  }
  return {
    sub: (decoded as { sub: string }).sub,
    role: (decoded as { role: UserRole }).role,
    ver: (decoded as { ver: number }).ver,
  };
}

export function resolveCookieSameSite(): 'lax' | 'strict' | 'none' {
  const env = getEnv();
  if (env.COOKIE_SAME_SITE) return env.COOKIE_SAME_SITE;
  if (
    env.NODE_ENV === 'production' &&
    env.FRONTEND_ORIGIN.startsWith('https://')
  ) {
    return 'none';
  }
  return 'lax';
}

export function getSessionCookieOptions(persistent = true): CookieOptions {
  const env = getEnv();
  const sameSite = resolveCookieSameSite();
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    ...(persistent ? { maxAge: parseDurationToMs(env.JWT_EXPIRES_IN) } : {}),
    path: '/',
  };
}

export function setSessionCookie(
  res: Response,
  token: string,
  persistent = true
): void {
  const env = getEnv();
  res.cookie(env.COOKIE_NAME, token, getSessionCookieOptions(persistent));
}

export function clearSessionCookie(res: Response): void {
  const env = getEnv();
  const { maxAge: _maxAge, ...options } = getSessionCookieOptions();
  res.clearCookie(env.COOKIE_NAME, options);
}
