import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRole, UserStatus } from '@prisma/client';

type ApprovalStatus =
  | 'pending_email'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'suspended';

interface MockUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  verified: boolean;
  emailVerified: boolean;
  approvalStatus: ApprovalStatus;
  companyName: string;
  companyWebsite: string;
  rejectionReason: string;
  requestedAt: Date | null;
  approvedAt: Date | null;
  tokenVersion: number;
  city: string;
  joinedAt: string;
  createdAt: Date;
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

interface MockEmailLog {
  id: string;
  to: string;
  subject: string;
  template: string;
  status: string;
  error: string;
  bodyHtml: string;
  bodyText: string;
  createdAt: Date;
}

const mockUsers = new Map<string, MockUser>();
const mockOtps = new Map<string, MockOtp>();
const mockEmailLogs: MockEmailLog[] = [];
const sentOtpCodes = new Map<string, string>();
let userSeq = 1;
let otpSeq = 1;
let logSeq = 1;

vi.mock('../lib/email.js', () => ({
  sendEmail: vi.fn(
    async (payload: {
      to: string;
      subject: string;
      text: string;
      html?: string;
      template?: string;
    }) => {
      mockEmailLogs.unshift({
        id: `log-${logSeq++}`,
        to: payload.to,
        subject: payload.subject,
        template: payload.template ?? 'general',
        status: 'sent',
        error: '',
        bodyHtml: payload.html ?? '',
        bodyText: payload.text,
        createdAt: new Date(),
      });
      const codeMatch = /\b(\d{6})\b/.exec(payload.subject);
      if (codeMatch && payload.template === 'verification_code') {
        sentOtpCodes.set(payload.to.toLowerCase(), codeMatch[1]);
      }
    }
  ),
}));

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    user: {
      findUnique: vi.fn(
        async ({ where }: { where: { id?: string; email?: string } }) => {
          for (const u of mockUsers.values()) {
            if (where.id && u.id === where.id) return { ...u };
            if (where.email && u.email === where.email) return { ...u };
          }
          return null;
        }
      ),
      findMany: vi.fn(async ({ where }: { where?: { role?: UserRole } }) => {
        return Array.from(mockUsers.values())
          .filter((u) => !where?.role || u.role === where.role)
          .map((u) => ({ ...u }));
      }),
      create: vi.fn(async ({ data }: { data: Partial<MockUser> }) => {
        const u: MockUser = {
          id: `u-${userSeq++}`,
          name: data.name ?? '',
          email: data.email ?? '',
          passwordHash: data.passwordHash ?? '',
          role: data.role ?? 'seeker',
          status: data.status ?? 'Active',
          verified: data.verified ?? false,
          emailVerified: data.emailVerified ?? false,
          approvalStatus: data.approvalStatus ?? 'approved',
          companyName: data.companyName ?? '',
          companyWebsite: data.companyWebsite ?? '',
          rejectionReason: data.rejectionReason ?? '',
          requestedAt: data.requestedAt ?? null,
          approvedAt: data.approvedAt ?? null,
          tokenVersion: 0,
          city: data.city ?? '',
          joinedAt: data.joinedAt ?? '22 Dec 2026',
          createdAt: new Date(),
        };
        mockUsers.set(u.id, u);
        return { ...u };
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Omit<Partial<MockUser>, 'tokenVersion'> & {
            tokenVersion?: number | { increment?: number };
          };
        }) => {
          const u = mockUsers.get(where.id);
          if (!u) throw new Error('User not found');
          const { tokenVersion, ...rest } = data;
          Object.assign(u, rest);
          if (typeof tokenVersion === 'number') {
            u.tokenVersion = tokenVersion;
          } else if (
            tokenVersion &&
            typeof tokenVersion === 'object' &&
            tokenVersion.increment
          ) {
            u.tokenVersion += tokenVersion.increment;
          }
          return { ...u };
        }
      ),
    },
    emailOtp: {
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { userId: string; usedAt?: null };
        }) => {
          const rows = Array.from(mockOtps.values())
            .filter(
              (o) =>
                o.userId === where.userId &&
                (where.usedAt === undefined || o.usedAt === where.usedAt)
            )
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          return rows[0] ? { ...rows[0] } : null;
        }
      ),
      count: vi.fn(async () => 0),
      create: vi.fn(
        async ({
          data,
        }: {
          data: { userId: string; codeHash: string; expiresAt: Date };
        }) => {
          const o: MockOtp = {
            id: `otp-${otpSeq++}`,
            userId: data.userId,
            codeHash: data.codeHash,
            expiresAt: data.expiresAt,
            attempts: 0,
            lockedAt: null,
            usedAt: null,
            createdAt: new Date(Date.now() + otpSeq),
          };
          mockOtps.set(o.id, o);
          return { ...o };
        }
      ),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<MockOtp> }) => {
          const o = mockOtps.get(where.id);
          if (!o) throw new Error('OTP not found');
          Object.assign(o, data);
          return { ...o };
        }
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { userId: string; usedAt?: null };
          data: Partial<MockOtp>;
        }) => {
          let count = 0;
          for (const o of mockOtps.values()) {
            if (o.userId === where.userId && o.usedAt === null) {
              Object.assign(o, data);
              count += 1;
            }
          }
          return { count };
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        mockOtps.delete(where.id);
        return {};
      }),
    },
    adminAuditLog: {
      create: vi.fn(async ({ data }) => ({ id: 'audit-1', ...data })),
      findMany: vi.fn(async () => []),
    },
    emailLog: {
      create: vi.fn(async ({ data }) => {
        const entry: MockEmailLog = {
          id: `log-${logSeq++}`,
          ...data,
          createdAt: new Date(),
        };
        mockEmailLogs.unshift(entry);
        return entry;
      }),
      findMany: vi.fn(async () => [...mockEmailLogs]),
    },
  },
}));

import { createApp } from '../app.js';
import { hashPassword, signSessionToken } from '../lib/auth.js';
import { getEnv } from '../lib/env.js';

describe('Recruiter Company Email, OTP, Admin Approval & Email Logs', () => {
  beforeEach(async () => {
    mockUsers.clear();
    mockOtps.clear();
    mockEmailLogs.length = 0;
    sentOtpCodes.clear();
    userSeq = 1;
    otpSeq = 1;
    logSeq = 1;

    mockUsers.set('admin-1', {
      id: 'admin-1',
      name: 'MileHunt Admin',
      email: 'admin@milehunt.in',
      passwordHash: await hashPassword('Admin@12345'),
      role: 'admin',
      status: 'Active',
      verified: true,
      emailVerified: true,
      approvalStatus: 'approved',
      companyName: 'MileHunt',
      companyWebsite: 'https://milehunt.in',
      rejectionReason: '',
      requestedAt: null,
      approvedAt: new Date(),
      tokenVersion: 0,
      city: 'Mumbai',
      joinedAt: '01 Dec 2026',
      createdAt: new Date(),
    });
  });

  it('allows personal emails like Gmail as well as organization emails for recruiters while rejecting invalid email syntax', async () => {
    const app = createApp({ authRateLimit: { max: 100 } });

    const gmailRes = await request(app).post('/api/auth/register').send({
      name: 'Gmail Recruiter',
      companyName: 'Test Co',
      email: 'hr.testco@gmail.com',
      password: 'StrongPassword@123',
      role: 'recruiter',
    });
    expect(gmailRes.status).toBe(201);
    expect(gmailRes.body.requiresVerification).toBe(true);

    const invalidRes = await request(app).post('/api/auth/register').send({
      name: 'Bad Email',
      companyName: 'Test Co',
      email: 'not-an-email',
      password: 'StrongPassword@123',
      role: 'recruiter',
    });
    expect(invalidRes.status).toBe(400);

    // Seeker with Gmail still succeeds
    const seekerRes = await request(app).post('/api/auth/register').send({
      name: 'Happy Seeker',
      email: 'seeker@gmail.com',
      password: 'StrongPassword@123',
      role: 'seeker',
    });
    expect(seekerRes.status).toBe(201);
  });

  it('requires company name, sends OTP, sets pending_approval on verify without logging in, blocks login until approved, supports reject with reason, and logs emails', async () => {
    const app = createApp({ authRateLimit: { max: 100 } });
    const adminCookie = `${getEnv().COOKIE_NAME}=${signSessionToken(
      {
        id: 'admin-1',
        name: 'MileHunt Admin',
        email: 'admin@milehunt.in',
        role: 'admin',
        verified: true,
      },
      0
    )}`;

    // Missing company name blocked
    const noCompany = await request(app).post('/api/auth/register').send({
      name: 'Vikram HR',
      email: 'hr@acmetech.in',
      password: 'StrongPassword@123',
      role: 'recruiter',
    });
    expect(noCompany.status).toBe(400);
    expect(noCompany.body.error.code).toBe('COMPANY_NAME_REQUIRED');

    // Step 1: Valid work email registers as pending_email & emails 6-digit OTP
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Vikram HR',
      companyName: 'AcmeTech India',
      companyWebsite: 'https://acmetech.in',
      email: 'hr@acmetech.in',
      password: 'StrongPassword@123',
      role: 'recruiter',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.requiresVerification).toBe(true);
    const code = sentOtpCodes.get('hr@acmetech.in');
    expect(code).toMatch(/^\d{6}$/);

    // Step 2: Verify OTP -> pending_approval, NO session cookie set
    const verify = await request(app).post('/api/auth/verify-otp').send({
      email: 'hr@acmetech.in',
      code,
    });
    expect(verify.status).toBe(200);
    expect(verify.body.pendingApproval).toBe(true);
    expect(verify.body.companyName).toBe('AcmeTech India');
    expect(verify.headers['set-cookie']).toBeUndefined();

    // Login while pending -> 403 RECRUITER_PENDING_APPROVAL
    const pendingLogin = await request(app).post('/api/auth/login').send({
      email: 'hr@acmetech.in',
      password: 'StrongPassword@123',
    });
    expect(pendingLogin.status).toBe(403);
    expect(pendingLogin.body.error.code).toBe('RECRUITER_PENDING_APPROVAL');

    // Admin sees pending recruiter in queue
    const queue = await request(app)
      .get('/api/admin/recruiter-approvals')
      .set('Cookie', adminCookie);
    expect(queue.status).toBe(200);
    expect(queue.body.pendingCount).toBe(1);
    const recId = queue.body.items[0].id as string;

    // Admin rejects with reason -> login blocked with reason
    const reject = await request(app)
      .post(`/api/admin/recruiter-approvals/${recId}/reject`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Domain mismatch' });
    expect(reject.status).toBe(200);
    expect(reject.body.emailSent).toBe(true);

    const rejectedLogin = await request(app).post('/api/auth/login').send({
      email: 'hr@acmetech.in',
      password: 'StrongPassword@123',
    });
    expect(rejectedLogin.status).toBe(403);
    expect(rejectedLogin.body.error.code).toBe('RECRUITER_REJECTED');
    expect(rejectedLogin.body.error.message).toContain('Domain mismatch');

    // Admin approves -> confirmation email sent & recruiter can now log in
    const approve = await request(app)
      .post(`/api/admin/recruiter-approvals/${recId}/approve`)
      .set('Cookie', adminCookie);
    expect(approve.status).toBe(200);
    expect(approve.body.emailSent).toBe(true);

    const approvedLogin = await request(app).post('/api/auth/login').send({
      email: 'hr@acmetech.in',
      password: 'StrongPassword@123',
    });
    expect(approvedLogin.status).toBe(200);
    expect(approvedLogin.body.user.role).toBe('recruiter');

    // Admin Sent Emails Log contains all 4 real email templates
    const logsRes = await request(app)
      .get('/api/admin/email-logs')
      .set('Cookie', adminCookie);
    expect(logsRes.status).toBe(200);
    const templates = logsRes.body.items.map(
      (l: { template: string }) => l.template
    );
    expect(templates).toContain('verification_code');
    expect(templates).toContain('approval_requested');
    expect(templates).toContain('recruiter_rejected');
    expect(templates).toContain('recruiter_approved');
  });
});
