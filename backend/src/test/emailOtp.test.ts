import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRole, UserStatus } from '@prisma/client';

const sentOtps: { to: string; name: string; code: string }[] = [];
let shouldFailResend = false;

vi.mock('../lib/resend.js', () => ({
  sendOtpEmail: vi.fn(async (params: { to: string; name: string; code: string }) => {
    if (shouldFailResend) {
      throw new (await import('../middleware/errorHandler.js')).AppError(
        502,
        'EMAIL_SEND_FAILED',
        'Could not send code'
      );
    }
    sentOtps.push(params);
  }),
}));

interface MockUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  verified: boolean;
  emailVerified: boolean;
  joinedAt: string;
  tokenVersion: number;
}

interface MockOtp {
  id: string;
  userId: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  lockedAt: Date | null;
  usedAt: Date | null;
  createdAt: Date;
}

const db = {
  users: new Map<string, MockUser>(),
  otps: new Map<string, MockOtp>(),
  nextUserId: 1,
  nextOtpId: 1,
};

function pick<T extends Record<string, unknown>>(
  row: T,
  select?: Record<string, boolean>
) {
  if (!select) return { ...row };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(select)) {
    if (v) out[k] = row[k];
  }
  return out;
}

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    user: {
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id?: string; email?: string };
          select?: Record<string, boolean>;
        }) => {
          let row: MockUser | undefined;
          if (where.id) row = db.users.get(where.id);
          else if (where.email) {
            for (const u of db.users.values()) {
              if (u.email === where.email) {
                row = u;
                break;
              }
            }
          }
          return row ? pick(row as unknown as Record<string, unknown>, select) : null;
        }
      ),
      create: vi.fn(
        async ({
          data,
          select,
        }: {
          data: Omit<MockUser, 'id' | 'tokenVersion'>;
          select?: Record<string, boolean>;
        }) => {
          const row: MockUser = {
            id: `usr-${db.nextUserId++}`,
            tokenVersion: 0,
            ...data,
          };
          db.users.set(row.id, row);
          return pick(row as unknown as Record<string, unknown>, select);
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
          select,
        }: {
          where: { id: string };
          data: Partial<MockUser>;
          select?: Record<string, boolean>;
        }) => {
          const updated = { ...db.users.get(where.id)!, ...data };
          db.users.set(where.id, updated);
          return pick(updated as unknown as Record<string, unknown>, select);
        }
      ),
    },
    emailOtp: {
      findFirst: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { userId: string; usedAt?: null };
          orderBy?: { createdAt: 'desc' };
          select?: Record<string, boolean>;
        }) => {
          const list = Array.from(db.otps.values())
            .filter(
              (o) =>
                o.userId === where.userId &&
                (where.usedAt === undefined || o.usedAt === where.usedAt)
            )
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          const row = list[0];
          return row ? pick(row as unknown as Record<string, unknown>, select) : null;
        }
      ),
      count: vi.fn(
        async ({
          where,
        }: {
          where: { userId: string; createdAt?: { gte: Date } };
        }) => {
          return Array.from(db.otps.values()).filter(
            (o) =>
              o.userId === where.userId &&
              (!where.createdAt || o.createdAt >= where.createdAt.gte)
          ).length;
        }
      ),
      create: vi.fn(
        async ({
          data,
          select,
        }: {
          data: { userId: string; codeHash: string; expiresAt: Date };
          select?: Record<string, boolean>;
        }) => {
          const row: MockOtp = {
            id: `otp-${db.nextOtpId++}`,
            ...data,
            attempts: 0,
            lockedAt: null,
            usedAt: null,
            createdAt: new Date(),
          };
          db.otps.set(row.id, row);
          return pick(row as unknown as Record<string, unknown>, select);
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<MockOtp>;
        }) => {
          const updated = { ...db.otps.get(where.id)!, ...data };
          db.otps.set(where.id, updated);
          return updated;
        }
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { userId: string; usedAt: null };
          data: Partial<MockOtp>;
        }) => {
          let count = 0;
          for (const [id, o] of db.otps.entries()) {
            if (o.userId === where.userId && o.usedAt === null) {
              db.otps.set(id, { ...o, ...data });
              count += 1;
            }
          }
          return { count };
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = db.otps.get(where.id);
        db.otps.delete(where.id);
        return row;
      }),
    },
  },
}));

import { createApp } from '../app.js';
import { hashEmailOtp } from '../lib/auth.js';

describe('Email OTP Verification (Resend)', () => {
  beforeEach(() => {
    sentOtps.length = 0;
    shouldFailResend = false;
    db.users.clear();
    db.otps.clear();
    db.nextUserId = 1;
    db.nextOtpId = 1;
  });

  it('registers unverified, hashes 6-digit OTP, blocks login until verified, verifies once, and logs user in', async () => {
    const app = createApp();
    const agent = request.agent(app);

    const reg = await agent.post('/api/auth/register').send({
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: 'StrongPassword@123',
      role: 'seeker',
    });

    expect(reg.status).toBe(201);
    expect(reg.body.requiresVerification).toBe(true);
    expect(reg.headers['set-cookie']).toBeUndefined();
    expect(sentOtps).toHaveLength(1);
    const code = sentOtps[0].code;
    expect(code).toMatch(/^\d{6}$/);

    // Stored OTP is hashed (not plaintext) and expires in ~10 minutes
    const storedOtp = Array.from(db.otps.values())[0];
    expect(storedOtp.codeHash).not.toBe(code);
    expect(storedOtp.codeHash).toBe(hashEmailOtp('usr-1', code));
    const ttlMs = storedOtp.expiresAt.getTime() - Date.now();
    expect(ttlMs).toBeGreaterThan(9 * 60 * 1000);
    expect(ttlMs).toBeLessThanOrEqual(10 * 60 * 1000 + 5000);

    // Unverified user cannot log in -> 403 EMAIL_NOT_VERIFIED
    const loginBefore = await agent.post('/api/auth/login').send({
      email: 'priya@example.com',
      password: 'StrongPassword@123',
    });
    expect(loginBefore.status).toBe(403);
    expect(loginBefore.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    expect(loginBefore.body.error.details).toEqual({ email: 'priya@example.com' });

    // Verify succeeds and sets httpOnly cookie
    const verify = await agent.post('/api/auth/verify-otp').send({
      email: 'priya@example.com',
      code,
    });
    expect(verify.status).toBe(200);
    expect(verify.body.user.email).toBe('priya@example.com');
    expect(verify.headers['set-cookie']?.[0]).toContain('HttpOnly');
    expect((await agent.get('/api/auth/me')).status).toBe(200);

    // Single-use: cannot verify again
    const reuse = await request(app).post('/api/auth/verify-otp').send({
      email: 'priya@example.com',
      code,
    });
    expect(reuse.status).toBe(400);
  });

  it('locks OTP after 5 wrong attempts', async () => {
    const app = createApp();
    await request(app).post('/api/auth/register').send({
      name: 'Lock Test',
      email: 'lock@example.com',
      password: 'StrongPassword@123',
      role: 'seeker',
    });

    const rightCode = sentOtps[0].code;
    const wrongCode = rightCode === '000000' ? '111111' : '000000';

    for (let i = 0; i < 4; i += 1) {
      const res = await request(app).post('/api/auth/verify-otp').send({
        email: 'lock@example.com',
        code: wrongCode,
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_OTP');
    }

    const fifth = await request(app).post('/api/auth/verify-otp').send({
      email: 'lock@example.com',
      code: wrongCode,
    });
    expect(fifth.status).toBe(429);
    expect(fifth.body.error.code).toBe('OTP_LOCKED');

    // Even the correct code is rejected once locked
    const afterLock = await request(app).post('/api/auth/verify-otp').send({
      email: 'lock@example.com',
      code: rightCode,
    });
    expect(afterLock.status).toBe(429);
    expect(afterLock.body.error.code).toBe('OTP_LOCKED');
  });

  it('rejects expired OTP codes', async () => {
    const app = createApp();
    await request(app).post('/api/auth/register').send({
      name: 'Exp Test',
      email: 'exp@example.com',
      password: 'StrongPassword@123',
      role: 'seeker',
    });
    const code = sentOtps[0].code;
    const otp = Array.from(db.otps.values())[0];
    otp.expiresAt = new Date(Date.now() - 1000);

    const res = await request(app).post('/api/auth/verify-otp').send({
      email: 'exp@example.com',
      code,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('OTP_EXPIRED');
  });

  it('enforces 60-second resend cooldown and hourly limit of 5', async () => {
    const app = createApp();
    await request(app).post('/api/auth/register').send({
      name: 'Resend User',
      email: 'resend@example.com',
      password: 'StrongPassword@123',
      role: 'seeker',
    });

    // Immediate resend hits 60s cooldown
    const tooSoon = await request(app).post('/api/auth/resend-otp').send({
      email: 'resend@example.com',
    });
    expect(tooSoon.status).toBe(429);
    expect(tooSoon.body.error.code).toBe('OTP_RESEND_COOLDOWN');

    // Age previous OTPs past 60s to send 4 more (total 5 in the last hour)
    for (let i = 0; i < 4; i += 1) {
      for (const o of db.otps.values()) {
        o.createdAt = new Date(Date.now() - 120_000);
      }
      const ok = await request(app).post('/api/auth/resend-otp').send({
        email: 'resend@example.com',
      });
      expect(ok.status).toBe(200);
    }

    // 6th OTP within the hour is blocked
    for (const o of db.otps.values()) {
      o.createdAt = new Date(Date.now() - 120_000);
    }
    const sixth = await request(app).post('/api/auth/resend-otp').send({
      email: 'resend@example.com',
    });
    expect(sixth.status).toBe(429);
    expect(sixth.body.error.code).toBe('OTP_HOURLY_LIMIT');
  });

  it('does not let an unverified signup block the real email owner, and returns "Could not send code" on Resend errors', async () => {
    const app = createApp();
    await request(app).post('/api/auth/register').send({
      name: 'Wrong Person',
      email: 'real@example.com',
      password: 'WrongPassword@123',
      role: 'seeker',
    });

    // Move OTP past 60s cooldown so real owner can reclaim the unverified email
    for (const o of db.otps.values()) {
      o.createdAt = new Date(Date.now() - 120_000);
    }
    const reclaim = await request(app).post('/api/auth/register').send({
      name: 'Real Owner',
      companyName: 'Real Corp',
      email: 'real@example.com',
      password: 'RealPassword@456',
      role: 'recruiter',
    });
    expect(reclaim.status).toBe(201);
    expect(reclaim.body.requiresVerification).toBe(true);

    const newCode = sentOtps[sentOtps.length - 1].code;
    const verified = await request(app).post('/api/auth/verify-otp').send({
      email: 'real@example.com',
      code: newCode,
    });
    expect(verified.status).toBe(200);
    expect(verified.body.pendingApproval).toBe(true);
    expect(verified.body.companyName).toBe('Real Corp');

    // Now that it IS verified, duplicate signup returns 409 EMAIL_TAKEN
    const dup = await request(app).post('/api/auth/register').send({
      name: 'Someone Else',
      email: 'real@example.com',
      password: 'OtherPassword@123',
      role: 'seeker',
    });
    expect(dup.status).toBe(409);

    // Resend error returns 502 "Could not send code" and cleans up unsent OTP
    shouldFailResend = true;
    const failRes = await request(app).post('/api/auth/register').send({
      name: 'Fail Email',
      email: 'fail@example.com',
      password: 'StrongPassword@123',
      role: 'seeker',
    });
    expect(failRes.status).toBe(502);
    expect(failRes.body.error.message).toBe('Could not send code');
    const failUser = Array.from(db.users.values()).find(
      (u) => u.email === 'fail@example.com'
    )!;
    const leftoverOtps = Array.from(db.otps.values()).filter(
      (o) => o.userId === failUser.id
    );
    expect(leftoverOtps).toHaveLength(0);
  });
});
