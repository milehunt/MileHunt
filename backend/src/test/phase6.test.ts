import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ReportStatus,
  ReportTargetType,
  UserRole,
  UserStatus,
} from '@prisma/client';

const sentOtps = new Map<string, string>();

vi.mock('../lib/resend.js', () => ({
  sendOtpEmail: vi.fn(async ({ to, code }: { to: string; code: string }) => {
    sentOtps.set(to, code);
  }),
}));

const sentEmails: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}[] = [];

vi.mock('../lib/email.js', () => ({
  sendEmail: vi.fn(async (payload) => {
    sentEmails.push(payload);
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

interface MockResetToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface MockContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: Date;
}

interface MockReport {
  id: string;
  targetType: ReportTargetType;
  targetTitle: string;
  reason: string;
  reportedBy: string;
  reporterId: string | null;
  createdAt: string;
  status: ReportStatus;
}

const db = {
  users: new Map<string, MockUser>(),
  otps: new Map<string, MockOtp>(),
  resetTokens: new Map<string, MockResetToken>(),
  contacts: [] as MockContactMessage[],
  reports: [] as MockReport[],
  nextUserId: 1,
  nextOtpId: 1,
  nextTokenId: 1,
  nextContactId: 1,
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
        }: {
          where: { id: string };
          data: {
            passwordHash?: string;
            emailVerified?: boolean;
            tokenVersion?: { increment: number };
          };
        }) => {
          const row = db.users.get(where.id)!;
          const updated: MockUser = {
            ...row,
            ...(data.passwordHash !== undefined
              ? { passwordHash: data.passwordHash }
              : {}),
            ...(data.emailVerified !== undefined
              ? { emailVerified: data.emailVerified }
              : {}),
            ...(data.tokenVersion?.increment
              ? { tokenVersion: row.tokenVersion + data.tokenVersion.increment }
              : {}),
          };
          db.users.set(where.id, updated);
          return updated;
        }
      ),
    },
    emailOtp: {
      findFirst: vi.fn(
        async ({ where }: { where: { userId: string; usedAt?: null } }) =>
          Array.from(db.otps.values())
            .filter((o) => o.userId === where.userId && (where.usedAt === undefined || o.usedAt === where.usedAt))
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null
      ),
      count: vi.fn(async ({ where }: { where: { userId: string; createdAt?: { gte: Date } } }) =>
        Array.from(db.otps.values()).filter(
          (o) => o.userId === where.userId && (!where.createdAt || o.createdAt >= where.createdAt.gte)
        ).length
      ),
      create: vi.fn(async ({ data }: { data: { userId: string; codeHash: string; expiresAt: Date } }) => {
        const row: MockOtp = {
          id: `otp-${db.nextOtpId++}`,
          ...data,
          attempts: 0,
          lockedAt: null,
          usedAt: null,
          createdAt: new Date(),
        };
        db.otps.set(row.id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockOtp> }) => {
        const updated = { ...db.otps.get(where.id)!, ...data };
        db.otps.set(where.id, updated);
        return updated;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { userId: string; usedAt: null }; data: Partial<MockOtp> }) => {
        let count = 0;
        for (const [id, o] of db.otps.entries()) {
          if (o.userId === where.userId && o.usedAt === null) {
            db.otps.set(id, { ...o, ...data });
            count += 1;
          }
        }
        return { count };
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = db.otps.get(where.id);
        db.otps.delete(where.id);
        return row;
      }),
    },
    passwordResetToken: {
      findUnique: vi.fn(
        async ({ where }: { where: { tokenHash: string } }) => {
          for (const t of db.resetTokens.values()) {
            if (t.tokenHash === where.tokenHash) return { ...t };
          }
          return null;
        }
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: { userId: string; tokenHash: string; expiresAt: Date };
        }) => {
          const row: MockResetToken = {
            id: `prt-${db.nextTokenId++}`,
            ...data,
            usedAt: null,
            createdAt: new Date(),
          };
          db.resetTokens.set(row.id, row);
          return row;
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { usedAt: Date };
        }) => {
          const row = db.resetTokens.get(where.id)!;
          const updated = { ...row, ...data };
          db.resetTokens.set(where.id, updated);
          return updated;
        }
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { userId: string; usedAt: null };
          data: { usedAt: Date };
        }) => {
          let count = 0;
          for (const [id, row] of db.resetTokens.entries()) {
            if (row.userId === where.userId && row.usedAt === null) {
              db.resetTokens.set(id, { ...row, ...data });
              count += 1;
            }
          }
          return { count };
        }
      ),
    },
    contactMessage: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: Omit<MockContactMessage, 'id' | 'createdAt'>;
        }) => {
          const row: MockContactMessage = {
            id: `msg-${db.nextContactId++}`,
            ...data,
            createdAt: new Date(),
          };
          db.contacts.push(row);
          return { id: row.id, createdAt: row.createdAt };
        }
      ),
    },
    report: {
      create: vi.fn(async ({ data }: { data: MockReport }) => {
        db.reports.push(data);
        return data;
      }),
    },
  },
}));

import { createApp } from '../app.js';
import { hashResetToken } from '../lib/auth.js';

describe('Phase 6 - Password Reset & Contact Emails', () => {
  beforeEach(() => {
    sentEmails.length = 0;
    sentOtps.clear();
    db.users.clear();
    db.otps.clear();
    db.resetTokens.clear();
    db.contacts.length = 0;
    db.reports.length = 0;
    db.nextUserId = 1;
    db.nextOtpId = 1;
    db.nextTokenId = 1;
    db.nextContactId = 1;
  });

  it('sends hashed 30-min reset token only if user exists, returns identical response otherwise, resets once, and ends existing sessions', async () => {
    const app = createApp();
    const sessionA = request.agent(app);
    const sessionB = request.agent(app);

    // Register & verify user (creates sessionA) and log in again (creates sessionB)
    const reg = await sessionA.post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'OldPassword@123',
      role: 'seeker',
    });
    expect(reg.status).toBe(201);
    const verifyA = await sessionA.post('/api/auth/verify-otp').send({
      email: 'aarav@example.com',
      code: sentOtps.get('aarav@example.com'),
    });
    expect(verifyA.status).toBe(200);

    const loginB = await sessionB.post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'OldPassword@123',
    });
    expect(loginB.status).toBe(200);

    // Unknown email gets identical response and sends NO email
    const unknownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'missing@example.com' });
    const knownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'aarav@example.com' });

    expect(unknownRes.status).toBe(200);
    expect(knownRes.status).toBe(200);
    expect(unknownRes.body).toEqual(knownRes.body);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('aarav@example.com');

    // Extract raw token from mocked email
    const match = /token=([0-9a-f]+)/.exec(sentEmails[0].text);
    expect(match).not.toBeNull();
    const rawToken = match![1];
    expect(JSON.stringify(knownRes.body)).not.toContain(rawToken);

    // Verify stored token is hashed (NOT plaintext) and expires in ~30 minutes
    const stored = Array.from(db.resetTokens.values())[0];
    expect(stored.tokenHash).toBe(hashResetToken(rawToken));
    expect(stored.tokenHash).not.toBe(rawToken);
    const ttlMs = stored.expiresAt.getTime() - Date.now();
    expect(ttlMs).toBeGreaterThan(28 * 60 * 1000);
    expect(ttlMs).toBeLessThanOrEqual(30 * 60 * 1000 + 5000);

    // Reset password succeeds
    const resetOk = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'NewPassword@456' });
    expect(resetOk.status).toBe(200);

    // Single-use: reusing same token fails
    const resetAgain = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'AnotherPassword@789' });
    expect(resetAgain.status).toBe(400);
    expect(resetAgain.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');

    // Both previously active sessions are now ended immediately!
    expect((await sessionA.get('/api/auth/me')).status).toBe(401);
    expect((await sessionB.get('/api/auth/me')).status).toBe(401);

    // Old password rejected, new password accepted
    expect(
      (
        await request(app).post('/api/auth/login').send({
          email: 'aarav@example.com',
          password: 'OldPassword@123',
        })
      ).status
    ).toBe(401);
    expect(
      (
        await request(app).post('/api/auth/login').send({
          email: 'aarav@example.com',
          password: 'NewPassword@456',
        })
      ).status
    ).toBe(200);
  });

  it('rejects expired reset tokens', async () => {
    const app = createApp();
    const rawToken = 'a'.repeat(64);
    db.resetTokens.set('prt-exp', {
      id: 'prt-exp',
      userId: 'usr-1',
      tokenHash: hashResetToken(rawToken),
      expiresAt: new Date(Date.now() - 60_000),
      usedAt: null,
      createdAt: new Date(Date.now() - 31 * 60_000),
    });

    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'NewPassword@456' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
  });

  it('saves contact message and emails SUPPORT_EMAIL', async () => {
    const app = createApp();

    const bad = await request(app).post('/api/contact').send({
      name: 'A',
      email: 'not-an-email',
      subject: 'Hi',
      message: 'short',
    });
    expect(bad.status).toBe(400);

    const res = await request(app).post('/api/contact').send({
      name: 'Priya Nair',
      email: 'priya@example.com',
      subject: 'Question about hiring groups',
      message: 'Hi team, how do verified hiring groups get approved?',
    });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(db.contacts).toHaveLength(1);
    expect(db.contacts[0].email).toBe('priya@example.com');

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('milehunt.india@gmail.com');
    expect(sentEmails[0].replyTo).toBe('priya@example.com');
    expect(sentEmails[0].subject).toContain('Question about hiring groups');
    expect(db.reports).toHaveLength(0);
  });

  it('creates an admin-queue bug report while keeping the contact message and support email', async () => {
    const app = createApp();
    const res = await request(app).post('/api/contact').send({
      name: 'Priya Nair',
      email: 'priya@example.com',
      subject: 'Bug report: Profile page error',
      message: 'The profile page shows an error after saving.',
      kind: 'bug_report',
    });

    expect(res.status).toBe(201);
    expect(res.body.reportCreated).toBe(true);
    expect(db.contacts).toHaveLength(1);
    expect(db.reports).toHaveLength(1);
    expect(db.reports[0]).toMatchObject({
      targetType: 'Bug',
      targetTitle: 'Profile page error',
      reason: 'The profile page shows an error after saving.',
      reportedBy: 'Priya Nair <priya@example.com>',
      reporterId: null,
      status: 'Open',
    });
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('milehunt.india@gmail.com');
  });

  it('rate-limits forgot-password, reset-password, and contact endpoints', async () => {
    const app = createApp({ authRateLimit: { windowMs: 60_000, max: 1 } });

    expect(
      (await request(app).post('/api/auth/forgot-password').send({ email: 'a@b.com' })).status
    ).toBe(200);
    expect(
      (await request(app).post('/api/auth/forgot-password').send({ email: 'a@b.com' })).status
    ).toBe(429);

    expect(
      (await request(app).post('/api/auth/reset-password').send({ token: 'x'.repeat(20), password: 'Password@123' })).status
    ).toBe(400);
    expect(
      (await request(app).post('/api/auth/reset-password').send({ token: 'x'.repeat(20), password: 'Password@123' })).status
    ).toBe(429);

    expect(
      (await request(app).post('/api/contact').send({
        name: 'Priya Nair',
        email: 'priya@example.com',
        subject: 'Hello team',
        message: 'Testing contact form rate limiting here.',
      })).status
    ).toBe(201);
    expect(
      (await request(app).post('/api/contact').send({
        name: 'Priya Nair',
        email: 'priya@example.com',
        subject: 'Hello team',
        message: 'Second message should be rate limited.',
      })).status
    ).toBe(429);
  });
});
