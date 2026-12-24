import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  JobModerationStatus,
  ReportStatus,
  ReportTargetType,
  TransactionStatus,
  UserRole,
  UserStatus,
  WorkMode,
} from '@prisma/client';

const sentOtps = new Map<string, string>();
const sentAdminEmails: { to: string; subject: string; text: string }[] = [];

vi.mock('../lib/resend.js', () => ({
  sendOtpEmail: vi.fn(async ({ to, code }: { to: string; code: string }) => {
    sentOtps.set(to, code);
  }),
}));

vi.mock('../lib/email.js', () => ({
  sendEmail: vi.fn(
    async (payload: { to: string; subject: string; text: string }) => {
      sentAdminEmails.push(payload);
    }
  ),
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
  city: string;
  state?: string;
  avatarUrl?: string | null;
  authProvider?: string;
  googleId?: string | null;
  linkedinId?: string | null;
  joinedAt: string;
  createdAt: Date;
  updatedAt?: Date;
}

interface MockOAuthAccount {
  id: string;
  provider: 'google' | 'linkedin';
  providerUserId: string;
  userId: string;
  createdAt: Date;
}

interface MockInterviewEvent {
  id: number;
  senderId: string;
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

interface MockJob {
  id: number;
  title: string;
  company: string;
  monogram: string;
  location: string;
  workMode: WorkMode;
  salary: string;
  minSalary: number;
  maxSalary: number;
  experience: string;
  match: number;
  category: string | null;
  skills: string[];
  postedAgo: string;
  hiringGroup: string;
  description: string;
  moderationStatus: JobModerationStatus;
  featured: boolean;
  recruiterId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockApp {
  id: string;
  userId: string;
  jobId: number;
  status: string;
  stepIndex: number;
  appliedDate: string;
  note: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MockCandidate {
  id: string;
  name: string;
  role: string;
  city: string;
  exp: string;
  ctc: string;
  notice: string;
  skills: string[];
  createdAt: Date;
}

interface MockShortlist {
  recruiterId: string;
  candidateId: string;
  createdAt: Date;
}

interface MockReport {
  id: string;
  targetType: ReportTargetType;
  targetTitle: string;
  reason: string;
  reportedBy: string;
  reporterId?: string | null;
  createdAt: string;
  status: ReportStatus;
}

interface MockAd {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  active: boolean;
  createdAt: Date;
}

interface MockAudit {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: Date;
}

interface MockTxn {
  id: string;
  userName: string;
  planName: string;
  amount: string;
  date: string;
  status: TransactionStatus;
}

const db = {
  users: new Map<string, MockUser>(),
  oauthAccounts: [] as MockOAuthAccount[],
  interviewEvents: [] as MockInterviewEvent[],
  userProfiles: new Map<string, Record<string, unknown>>(),
  otps: new Map<string, MockOtp>(),
  jobs: new Map<number, MockJob>(),
  applications: new Map<string, MockApp>(),
  candidates: new Map<string, MockCandidate>(),
  shortlists: new Map<string, MockShortlist>(),
  reports: new Map<string, MockReport>(),
  ads: new Map<string, MockAd>(),
  transactions: [] as MockTxn[],
  auditLogs: [] as MockAudit[],
  settings: {
    id: 1,
    autoApproveJobs: true,
    maintenanceMode: false,
    announcementBanner: '',
  },
  nextUserId: 1,
  nextOtpId: 1,
  nextJobId: 1,
  nextAppId: 1,
  nextAuditId: 1,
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

function matchesUserConstraint(actual: unknown, constraint: unknown): boolean {
  if (typeof constraint === 'string') return actual === constraint;
  if (!constraint || typeof constraint !== 'object') return true;
  const filter = constraint as Record<string, unknown>;
  if (filter.not === null && (actual === null || actual === undefined)) return false;
  if (Array.isArray(filter.in) && !filter.in.includes(actual)) return false;
  if (typeof filter.contains === 'string') {
    if (typeof actual !== 'string') return false;
    const value =
      filter.mode === 'insensitive' ? actual.toLowerCase() : actual;
    const query =
      filter.mode === 'insensitive'
        ? filter.contains.toLowerCase()
        : filter.contains;
    if (!value.includes(query)) return false;
  }
  return true;
}

function matchesUserWhere(
  user: MockUser,
  where?: Record<string, unknown>
): boolean {
  if (!where) return true;
  if (
    Array.isArray(where.AND) &&
    !where.AND.every(
      (condition) =>
        condition &&
        typeof condition === 'object' &&
        matchesUserWhere(user, condition as Record<string, unknown>)
    )
  ) {
    return false;
  }
  if (
    Array.isArray(where.OR) &&
    !where.OR.some(
      (condition) =>
        condition &&
        typeof condition === 'object' &&
        matchesUserWhere(user, condition as Record<string, unknown>)
    )
  ) {
    return false;
  }

  const fields: Record<string, unknown> = {
    authProvider: user.authProvider,
    googleId: user.googleId ?? null,
    linkedinId: user.linkedinId ?? null,
    name: user.name,
    email: user.email,
    city: user.city,
    role: user.role,
    status: user.status,
  };
  return Object.entries(where).every(([key, constraint]) => {
    if (key === 'AND' || key === 'OR') return true;
    return matchesUserConstraint(fields[key], constraint);
  });
}

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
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
    user: {
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: {
            id?: string;
            email?: string;
            googleId?: string;
            linkedinId?: string;
          };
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
          } else if (where.googleId) {
            row = Array.from(db.users.values()).find(
              (u) => u.googleId === where.googleId
            );
          } else if (where.linkedinId) {
            row = Array.from(db.users.values()).find(
              (u) => u.linkedinId === where.linkedinId
            );
          }
          return row ? pick(row as unknown as Record<string, unknown>, select) : null;
        }
      ),
      findMany: vi.fn(
        async ({
          where,
          select,
          skip,
          take,
        }: {
          where?: Record<string, unknown>;
          select?: Record<string, boolean>;
          skip?: number;
          take?: number;
        }) => {
          let list = Array.from(db.users.values()).filter((user) =>
            matchesUserWhere(user, where)
          );
          list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          if (skip !== undefined || take !== undefined) {
            list = list.slice(skip ?? 0, (skip ?? 0) + (take ?? list.length));
          }
          return list.map((u) => pick(u as unknown as Record<string, unknown>, select));
        }
      ),
      count: vi.fn(async ({ where }: { where?: Record<string, unknown> } = {}) =>
        Array.from(db.users.values()).filter((user) =>
          matchesUserWhere(user, where)
        ).length
      ),
      create: vi.fn(
        async ({
          data,
          select,
        }: {
          data: Omit<MockUser, 'id' | 'createdAt' | 'city'> & { city?: string };
          select?: Record<string, boolean>;
        }) => {
          const row: MockUser = {
            id: `usr-${db.nextUserId++}`,
            city: data.city ?? '',
            createdAt: new Date(),
            ...data,
            authProvider: data.authProvider ?? 'local',
            googleId: data.googleId ?? null,
            linkedinId: data.linkedinId ?? null,
            avatarUrl: data.avatarUrl ?? null,
            updatedAt: new Date(),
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
          const updated = {
            ...db.users.get(where.id)!,
            ...data,
            updatedAt: new Date(),
          };
          db.users.set(where.id, updated);
          return pick(updated as unknown as Record<string, unknown>, select);
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = db.users.get(where.id)!;
        db.users.delete(where.id);
        db.oauthAccounts = db.oauthAccounts.filter(
          (account) => account.userId !== where.id
        );
        return row;
      }),
    },
    oAuthAccount: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: {
            provider_providerUserId: {
              provider: 'google' | 'linkedin';
              providerUserId: string;
            };
          };
        }) =>
          db.oauthAccounts.find(
            (account) =>
              account.provider === where.provider_providerUserId.provider &&
              account.providerUserId === where.provider_providerUserId.providerUserId
          ) ?? null
      ),
      deleteMany: vi.fn(
        async ({
          where,
        }: {
          where: { userId: string; provider: 'google' | 'linkedin' };
        }) => {
          const before = db.oauthAccounts.length;
          db.oauthAccounts = db.oauthAccounts.filter(
            (account) =>
              account.userId !== where.userId ||
              account.provider !== where.provider
          );
          return { count: before - db.oauthAccounts.length };
        }
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            provider: 'google' | 'linkedin';
            providerUserId: string;
            userId: string;
          };
        }) => {
          const account = {
            id: `oauth-${db.oauthAccounts.length + 1}`,
            ...data,
            createdAt: new Date(),
          };
          db.oauthAccounts.push(account);
          return account;
        }
      ),
    },
    interviewEvent: {
      deleteMany: vi.fn(
        async ({ where }: { where: { senderId: string } }) => {
          const before = db.interviewEvents.length;
          db.interviewEvents = db.interviewEvents.filter(
            (event) => event.senderId !== where.senderId
          );
          return { count: before - db.interviewEvents.length };
        }
      ),
    },
    userProfile: {
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { userId: string };
          select?: Record<string, boolean>;
        }) => {
          const row = db.userProfiles.get(where.userId);
          return row ? pick(row, select) : null;
        }
      ),
      upsert: vi.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: { userId: string };
          create: Record<string, unknown>;
          update: Record<string, unknown>;
        }) => {
          const row = {
            ...create,
            ...db.userProfiles.get(where.userId),
            ...update,
          };
          db.userProfiles.set(where.userId, row);
          return row;
        }
      ),
    },
    job: {
      findMany: vi.fn(
        async ({
          where,
          include,
        }: {
          where?: { recruiterId?: string };
          include?: { _count?: unknown };
        }) => {
          let list = Array.from(db.jobs.values());
          if (where?.recruiterId) {
            list = list.filter((j) => j.recruiterId === where.recruiterId);
          }
          return list.map((j) => ({
            ...j,
            ...(include?._count
              ? {
                  _count: {
                    applications: Array.from(db.applications.values()).filter(
                      (a) => a.jobId === j.id
                    ).length,
                  },
                }
              : {}),
          }));
        }
      ),
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id: number };
          select?: Record<string, boolean>;
        }) => {
          const row = db.jobs.get(where.id);
          return row ? pick(row as unknown as Record<string, unknown>, select) : null;
        }
      ),
      count: vi.fn(async () => 0),
      create: vi.fn(async ({ data }: { data: Partial<MockJob> }) => {
        const now = new Date();
        const row: MockJob = {
          id: db.nextJobId++,
          title: data.title!,
          company: data.company!,
          monogram: data.monogram!,
          location: data.location!,
          workMode: data.workMode!,
          salary: data.salary!,
          minSalary: data.minSalary!,
          maxSalary: data.maxSalary!,
          experience: data.experience ?? '1–3 yrs',
          match: data.match ?? 95,
          category: data.category ?? null,
          skills: data.skills ?? [],
          postedAgo: data.postedAgo ?? 'Just now',
          hiringGroup: data.hiringGroup ?? 'Recruiter Direct Post',
          description: data.description!,
          moderationStatus: data.moderationStatus ?? 'Live',
          featured: data.featured ?? false,
          recruiterId: data.recruiterId ?? null,
          createdAt: now,
          updatedAt: now,
        };
        db.jobs.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: number }; data: Partial<MockJob> }) => {
          const updated = { ...db.jobs.get(where.id)!, ...data, updatedAt: new Date() };
          db.jobs.set(where.id, updated);
          return { ...updated };
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: number } }) => {
        const row = db.jobs.get(where.id)!;
        db.jobs.delete(where.id);
        return row;
      }),
      deleteMany: vi.fn(
        async ({ where }: { where: { recruiterId?: string } }) => {
          let count = 0;
          for (const [id, job] of db.jobs.entries()) {
            if (where.recruiterId && job.recruiterId === where.recruiterId) {
              db.jobs.delete(id);
              for (const [appKey, app] of db.applications.entries()) {
                if (app.jobId === id) db.applications.delete(appKey);
              }
              count += 1;
            }
          }
          return { count };
        }
      ),
    },
    application: {
      findMany: vi.fn(async ({ where }: { where: { jobId?: number; userId?: string } }) => {
        return Array.from(db.applications.values())
          .filter((a) => {
            if (where.jobId !== undefined && a.jobId !== where.jobId) return false;
            if (where.userId !== undefined && a.userId !== where.userId) return false;
            return true;
          })
          .map((a) => {
            const u = db.users.get(a.userId)!;
            return {
              ...a,
              user: {
                id: u.id,
                name: u.name,
                email: u.email,
                city: u.city,
                verified: u.verified,
                profile: null,
              },
            };
          });
      }),
      findUnique: vi.fn(
        async ({
          where,
          include,
          select,
        }: {
          where: { id?: string; userId_jobId?: { userId: string; jobId: number } };
          include?: { job?: unknown };
          select?: Record<string, boolean>;
        }) => {
          let row: MockApp | undefined;
          if (where.id) {
            row = Array.from(db.applications.values()).find((a) => a.id === where.id);
          } else if (where.userId_jobId) {
            row = db.applications.get(
              `${where.userId_jobId.userId}:${where.userId_jobId.jobId}`
            );
          }
          if (!row) return null;
          if (include?.job) {
            const job = db.jobs.get(row.jobId)!;
            return { ...row, job: { recruiterId: job.recruiterId } };
          }
          return pick(row as unknown as Record<string, unknown>, select);
        }
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: Omit<MockApp, 'id' | 'createdAt' | 'updatedAt'>;
        }) => {
          const now = new Date();
          const row: MockApp = {
            id: `app-${db.nextAppId++}`,
            ...data,
            createdAt: now,
            updatedAt: now,
          };
          db.applications.set(`${row.userId}:${row.jobId}`, row);
          return { ...row };
        }
      ),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<MockApp> }) => {
          for (const [k, v] of db.applications.entries()) {
            if (v.id === where.id) {
              const updated = { ...v, ...data, updatedAt: new Date() };
              db.applications.set(k, updated);
              return { ...updated };
            }
          }
          throw new Error('Not found');
        }
      ),
    },
    candidate: {
      findMany: vi.fn(async () => Array.from(db.candidates.values())),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        db.candidates.get(where.id) ?? null
      ),
    },
    recruiterShortlist: {
      findMany: vi.fn(async ({ where }: { where: { recruiterId: string } }) => {
        return Array.from(db.shortlists.values())
          .filter((s) => s.recruiterId === where.recruiterId)
          .map((s) => ({
            ...s,
            candidate: db.users.get(s.candidateId)!,
          }));
      }),
      upsert: vi.fn(
        async ({
          where,
          create,
        }: {
          where: { recruiterId_candidateId: { recruiterId: string; candidateId: string } };
          create: { recruiterId: string; candidateId: string };
        }) => {
          const key = `${where.recruiterId_candidateId.recruiterId}:${where.recruiterId_candidateId.candidateId}`;
          if (!db.shortlists.has(key)) {
            db.shortlists.set(key, { ...create, createdAt: new Date() });
          }
          return db.shortlists.get(key)!;
        }
      ),
      deleteMany: vi.fn(
        async ({ where }: { where: { recruiterId: string; candidateId: string } }) => {
          const existed = db.shortlists.delete(`${where.recruiterId}:${where.candidateId}`);
          return { count: existed ? 1 : 0 };
        }
      ),
    },
    report: {
      findMany: vi.fn(async () => Array.from(db.reports.values())),
      findUnique: vi.fn(
        async ({
          where,
          include,
        }: {
          where: { id: string };
          include?: { reporter?: { select: { email: boolean } } };
        }) => {
          const report = db.reports.get(where.id);
          if (!report || !include?.reporter) return report ?? null;
          const reporter = report.reporterId
            ? db.users.get(report.reporterId)
            : null;
          return {
            ...report,
            reporter: reporter ? { email: reporter.email } : null,
          };
        }
      ),
      create: vi.fn(async ({ data }: { data: MockReport }) => {
        db.reports.set(data.id, data);
        return { ...data };
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<MockReport> }) => {
          const updated = { ...db.reports.get(where.id)!, ...data };
          db.reports.set(where.id, updated);
          return { ...updated };
        }
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { reporterId: string };
          data: { reporterId: null; reportedBy: string };
        }) => {
          let count = 0;
          for (const [id, report] of db.reports.entries()) {
            if (report.reporterId === where.reporterId) {
              db.reports.set(id, { ...report, ...data });
              count += 1;
            }
          }
          return { count };
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const report = db.reports.get(where.id);
        db.reports.delete(where.id);
        return report;
      }),
    },
    adBanner: {
      findMany: vi.fn(async ({ where }: { where?: { active?: boolean } }) => {
        let list = Array.from(db.ads.values());
        if (where?.active !== undefined) {
          list = list.filter((a) => a.active === where.active);
        }
        return list;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        db.ads.get(where.id) ?? null
      ),
      create: vi.fn(async ({ data }: { data: Omit<MockAd, 'createdAt'> }) => {
        const row: MockAd = { ...data, createdAt: new Date() };
        db.ads.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<MockAd> }) => {
          const updated = { ...db.ads.get(where.id)!, ...data };
          db.ads.set(where.id, updated);
          return { ...updated };
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = db.ads.get(where.id)!;
        db.ads.delete(where.id);
        return row;
      }),
    },
    platformSetting: {
      findUnique: vi.fn(async () => ({ ...db.settings })),
      upsert: vi.fn(
        async ({ update }: { update: Partial<typeof db.settings> }) => {
          db.settings = { ...db.settings, ...update };
          return { ...db.settings };
        }
      ),
    },
    transaction: {
      findMany: vi.fn(async () => [...db.transactions]),
    },
    adminAuditLog: {
      create: vi.fn(async ({ data }: { data: Omit<MockAudit, 'id' | 'createdAt'> }) => {
        const row: MockAudit = {
          id: `audit-${db.nextAuditId++}`,
          ...data,
          createdAt: new Date(),
        };
        db.auditLogs.unshift(row);
        return row;
      }),
      findMany: vi.fn(async () => [...db.auditLogs]),
    },
  },
}));

import { createApp } from '../app.js';
import { hashPassword } from '../lib/auth.js';
import { prisma } from '../lib/prisma.js';

async function registerAgent(
  app: ReturnType<typeof createApp>,
  name: string,
  email: string,
  role: 'seeker' | 'recruiter'
) {
  const agent = request.agent(app);
  const reg = await agent.post('/api/auth/register').send({
    name,
    email,
    password: 'StrongPassword@123',
    role,
    ...(role === 'recruiter' ? { companyName: 'TestCorp' } : {}),
  });
  expect(reg.status).toBe(201);
  const code = sentOtps.get(email.trim().toLowerCase());
  const res = await agent.post('/api/auth/verify-otp').send({ email, code });
  expect(res.status).toBe(200);
  if (role === 'recruiter') {
    for (const u of db.users.values()) {
      if (u.email === email.trim().toLowerCase()) {
        (u as unknown as { approvalStatus?: string }).approvalStatus = 'approved';
      }
    }
    const loginRes = await agent.post('/api/auth/login').send({
      email,
      password: 'StrongPassword@123',
    });
    expect(loginRes.status).toBe(200);
    return { agent, user: loginRes.body.user as { id: string; role: UserRole } };
  }
  return { agent, user: res.body.user as { id: string; role: UserRole } };
}

async function createAdminAgent(app: ReturnType<typeof createApp>) {
  const passwordHash = await hashPassword('AdminStrong@123');
  const admin: MockUser = {
    id: 'admin-1',
    name: 'MileHunt Admin',
    email: 'admin@milehunt.in',
    passwordHash,
    role: 'admin',
    status: 'Active',
    verified: true,
    emailVerified: true,
    city: 'Mumbai',
    joinedAt: '10 Dec 2026',
    createdAt: new Date(),
  };
  db.users.set(admin.id, admin);
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({
    email: admin.email,
    password: 'AdminStrong@123',
  });
  expect(res.status).toBe(200);
  return { agent, user: admin };
}

describe('Phase 4 - Recruiter & Admin Features', () => {
  beforeEach(() => {
    db.users.clear();
    db.oauthAccounts = [];
    db.interviewEvents = [];
    db.userProfiles.clear();
    db.otps.clear();
    sentOtps.clear();
    sentAdminEmails.length = 0;
    db.jobs.clear();
    db.applications.clear();
    db.candidates.clear();
    db.shortlists.clear();
    db.reports.clear();
    db.ads.clear();
    db.transactions = [
      {
        id: 'TXN-9041',
        userName: 'Vikram Mehta',
        planName: 'Recruiter Pass (₹499/mo)',
        amount: '₹499',
        date: '21 Dec 2026',
        status: 'Paid',
      },
    ];
    db.auditLogs = [];
    db.settings = {
      id: 1,
      autoApproveJobs: true,
      maintenanceMode: false,
      announcementBanner: '',
    };
    db.nextUserId = 1;
    db.nextOtpId = 1;
    db.nextJobId = 1;
    db.nextAppId = 1;
    db.nextAuditId = 1;
    db.candidates.set('c1', {
      id: 'c1',
      name: 'Aarav Kulkarni',
      role: 'Full Stack Developer',
      city: 'Mumbai',
      exp: '2 yrs',
      ctc: '₹8–12 LPA',
      notice: 'Immediate Joiner',
      skills: ['React', 'Node.js'],
      createdAt: new Date(),
    });
  });

  it('scopes recruiter jobs, applicants, status updates, and shortlists to the owning recruiter', async () => {
    const app = createApp();
    const { agent: rec1 } = await registerAgent(app, 'Rec 1', 'rec1@test.in', 'recruiter');
    const { agent: rec2 } = await registerAgent(app, 'Rec 2', 'rec2@test.in', 'recruiter');
    const { agent: seeker } = await registerAgent(app, 'Seeker', 'seek@test.in', 'seeker');

    const j1 = (
      await rec1.post('/api/jobs').send({
        title: 'Rec1 Role',
        company: 'OneCo',
        location: 'Mumbai',
        workMode: 'Remote',
        minSalary: 8,
        maxSalary: 14,
        description: 'Recruiter 1 job listing description.',
      })
    ).body.job;
    const j2 = (
      await rec2.post('/api/jobs').send({
        title: 'Rec2 Role',
        company: 'TwoCo',
        location: 'Pune',
        workMode: 'Hybrid',
        minSalary: 10,
        maxSalary: 18,
        description: 'Recruiter 2 job listing description.',
      })
    ).body.job;

    const appRes = await seeker.post(`/api/applications/${j1.id}`);
    const applicationId = appRes.body.application.id as string;

    // Each recruiter sees only their own jobs
    const r1Jobs = await rec1.get('/api/recruiter/jobs');
    expect(r1Jobs.status).toBe(200);
    expect(r1Jobs.body.items).toHaveLength(1);
    expect(r1Jobs.body.items[0].id).toBe(j1.id);
    expect(r1Jobs.body.items[0].applicantsCount).toBe(1);

    // Rec1 can view applicants on own job; Rec2 gets 403!
    const r1Apps = await rec1.get(`/api/recruiter/jobs/${j1.id}/applicants`);
    expect(r1Apps.status).toBe(200);
    expect(r1Apps.body.items).toHaveLength(1);
    expect(
      (await rec2.get(`/api/recruiter/jobs/${j1.id}/applicants`)).status
    ).toBe(403);

    // Rec2 cannot change status on Rec1's job application; Rec1 can!
    expect(
      (
        await rec2
          .patch(`/api/recruiter/applications/${applicationId}/status`)
          .send({ status: 'Shortlisted' })
      ).status
    ).toBe(403);
    const upd = await rec1
      .patch(`/api/recruiter/applications/${applicationId}/status`)
      .send({ status: 'Interview Scheduled', note: 'Call at 4 PM' });
    expect(upd.status).toBe(200);
    expect(upd.body.application.status).toBe('Interview Scheduled');
    expect(upd.body.application.stepIndex).toBe(3);

    // Shortlists isolated per recruiter (using real seeker ID)
    const seekerId = (await seeker.get('/api/auth/me')).body.user.id as string;
    expect((await rec1.post(`/api/recruiter/shortlist/${seekerId}`)).status).toBe(201);
    expect((await rec1.get('/api/recruiter/shortlist')).body.shortlistedCandidateIds).toEqual([seekerId]);
    expect((await rec2.get('/api/recruiter/shortlist')).body.shortlistedCandidateIds).toEqual([]);
    expect((await rec1.delete(`/api/recruiter/shortlist/${seekerId}`)).status).toBe(200);
    expect((await rec1.get('/api/recruiter/shortlist')).body.shortlistedCandidateIds).toEqual([]);

    // Seekers blocked from recruiter routes
    expect((await seeker.get('/api/recruiter/jobs')).status).toBe(403);
    expect((await rec2.get(`/api/recruiter/jobs/${j2.id}/applicants`)).status).toBe(200);
  });

  it('allows logged-in users to report a job and blocks unauthenticated reports', async () => {
    const app = createApp();
    const { agent: rec } = await registerAgent(app, 'Rec', 'r@test.in', 'recruiter');
    const { agent: seeker } = await registerAgent(app, 'Priya Nair', 'p@test.in', 'seeker');
    const job = (
      await rec.post('/api/jobs').send({
        title: 'Questionable Job',
        company: 'ShadyCo',
        location: 'Mumbai',
        workMode: 'On-site',
        minSalary: 4,
        maxSalary: 6,
        description: 'Job description to be reported.',
      })
    ).body.job;

    expect(
      (await request(app).post('/api/reports').send({ jobId: job.id, reason: 'Mismatch' })).status
    ).toBe(401);

    const repRes = await seeker.post('/api/reports').send({
      jobId: job.id,
      reason: 'Salary range does not match JD',
      reportedBy: 'Spoofed Name',
    });
    expect(repRes.status).toBe(201);
    expect(repRes.body.report.reportedBy).toBe('Priya Nair');
    expect(repRes.body.report.status).toBe('Open');
  });

  it('protects every admin route from unauthenticated, seeker, and recruiter users', async () => {
    const app = createApp();
    const { agent: seeker } = await registerAgent(app, 'Seeker', 's@test.in', 'seeker');
    const { agent: rec } = await registerAgent(app, 'Rec', 'r@test.in', 'recruiter');

    const adminPaths = [
      '/api/admin/jobs',
      '/api/admin/users',
      '/api/admin/users/user-id/profile',
      '/api/admin/reports',
      '/api/admin/social-users',
      '/api/admin/ads',
      '/api/admin/settings',
      '/api/admin/transactions',
      '/api/admin/audit-logs',
    ];

    for (const p of adminPaths) {
      expect((await request(app).get(p)).status).toBe(401);
      expect((await seeker.get(p)).status).toBe(403);
      expect((await rec.get(p)).status).toBe(403);
    }
  });

  it('lists, filters, edits, unlinks, and deletes only Google or LinkedIn users', async () => {
    const app = createApp();
    const now = Date.now();
    const addSocialUser = (
      user: Partial<MockUser> & Pick<MockUser, 'id' | 'name' | 'email'>
    ) => {
      const row: MockUser = {
        ...user,
        passwordHash: 'never-return-this',
        role: user.role ?? 'seeker',
        status: user.status ?? 'Active',
        verified: user.verified ?? false,
        emailVerified: user.emailVerified ?? true,
        city: user.city ?? '',
        joinedAt: user.joinedAt ?? new Date(now).toISOString(),
        createdAt: user.createdAt ?? new Date(now - db.users.size * 1000),
        authProvider: user.authProvider ?? 'local',
        googleId: user.googleId ?? null,
        linkedinId: user.linkedinId ?? null,
      };
      db.users.set(row.id, row);
      return row;
    };
    const googleUser = addSocialUser({
      id: 'social-google',
      name: 'Google Person',
      email: 'google@example.com',
      authProvider: 'google',
      googleId: 'google-id-1',
    });
    const linkedinUser = addSocialUser({
      id: 'social-linkedin',
      name: 'LinkedIn Person',
      email: 'linkedin@example.com',
      authProvider: 'linkedin',
      linkedinId: 'linkedin-id-1',
    });
    const linkedUser = addSocialUser({
      id: 'social-linked',
      name: 'Dual Provider',
      email: 'dual@example.com',
      authProvider: 'google',
      googleId: 'google-id-2',
      linkedinId: 'linkedin-id-2',
    });
    addSocialUser({
      id: 'local-only',
      name: 'Local Person',
      email: 'local@example.com',
    });
    db.oauthAccounts.push(
      {
        id: 'oauth-google-1',
        provider: 'google',
        providerUserId: googleUser.googleId!,
        userId: googleUser.id,
        createdAt: new Date(),
      },
      {
        id: 'oauth-linkedin-1',
        provider: 'linkedin',
        providerUserId: linkedinUser.linkedinId!,
        userId: linkedinUser.id,
        createdAt: new Date(),
      },
      {
        id: 'oauth-google-2',
        provider: 'google',
        providerUserId: linkedUser.googleId!,
        userId: linkedUser.id,
        createdAt: new Date(),
      },
      {
        id: 'oauth-linkedin-2',
        provider: 'linkedin',
        providerUserId: linkedUser.linkedinId!,
        userId: linkedUser.id,
        createdAt: new Date(),
      }
    );
    const { agent: admin, user: adminUser } = await createAdminAgent(app);

    const firstPage = await admin
      .get('/api/admin/social-users?page=1&limit=2')
      .expect(200);
    expect(firstPage.body.total).toBe(3);
    expect(firstPage.body.googleCount).toBe(2);
    expect(firstPage.body.linkedinCount).toBe(2);
    expect(firstPage.body.items).toHaveLength(2);
    expect(firstPage.body.pagination.totalPages).toBe(2);
    expect(
      firstPage.body.items.every(
        (user: Record<string, unknown>) => !('passwordHash' in user)
      )
    ).toBe(true);

    const secondPage = await admin
      .get('/api/admin/social-users?page=2&limit=2')
      .expect(200);
    expect(secondPage.body.items).toHaveLength(1);
    expect(
      [...firstPage.body.items, ...secondPage.body.items].some(
        (user: { id: string }) => user.id === 'local-only'
      )
    ).toBe(false);

    const googleResults = await admin
      .get('/api/admin/social-users?provider=google&search=google-id-1')
      .expect(200);
    expect(googleResults.body.pagination.total).toBe(1);
    expect(googleResults.body.items[0].id).toBe(googleUser.id);

    const linkedinResults = await admin
      .get('/api/admin/social-users?provider=linkedin')
      .expect(200);
    expect(linkedinResults.body.pagination.total).toBe(2);

    const updated = await admin
      .patch(`/api/admin/social-users/${googleUser.id}`)
      .send({
        name: 'Updated Google Person',
        email: 'GOOGLE-UPDATED@EXAMPLE.COM',
        role: 'recruiter',
        isVerified: true,
        googleId: 'google-id-updated',
      })
      .expect(200);
    expect(updated.body.user).toMatchObject({
      name: 'Updated Google Person',
      email: 'google-updated@example.com',
      role: 'recruiter',
      isVerified: true,
      googleId: 'google-id-updated',
    });
    expect(
      db.oauthAccounts.some(
        (account) =>
          account.userId === googleUser.id &&
          account.provider === 'google' &&
          account.providerUserId === 'google-id-updated'
      )
    ).toBe(true);

    await admin
      .patch(`/api/admin/social-users/${googleUser.id}`)
      .send({ googleId: linkedUser.googleId })
      .expect(409);

    const unlinked = await admin
      .patch(`/api/admin/social-users/${linkedinUser.id}`)
      .send({ linkedinId: '' })
      .expect(200);
    expect(unlinked.body.user.linkedinId).toBeNull();
    expect(unlinked.body.user.authProvider).toBe('local');
    expect(
      db.oauthAccounts.some((account) => account.userId === linkedinUser.id)
    ).toBe(false);
    await admin
      .get('/api/admin/social-users?search=linkedin@example.com')
      .expect(200)
      .then((response) =>
        expect(response.body.pagination.total).toBe(0)
      );

    await admin.delete('/api/admin/social-users/local-only').expect(404);
    await admin
      .delete(`/api/admin/social-users/${adminUser.id}`)
      .expect(400);
    db.interviewEvents.push({ id: 1, senderId: googleUser.id });
    db.reports.set('report-social-delete', {
      id: 'report-social-delete',
      targetType: 'Job',
      targetTitle: 'Reported job',
      reason: 'Misleading information',
      reportedBy: googleUser.name,
      reporterId: googleUser.id,
      createdAt: new Date().toISOString(),
      status: 'Open',
    });
    await admin.delete(`/api/admin/social-users/${googleUser.id}`).expect(200);
    expect(db.users.has(googleUser.id)).toBe(false);
    expect(
      db.oauthAccounts.some((account) => account.userId === googleUser.id)
    ).toBe(false);
    expect(
      db.interviewEvents.some((event) => event.senderId === googleUser.id)
    ).toBe(false);
    expect(db.reports.get('report-social-delete')).toMatchObject({
      reporterId: null,
      reportedBy: 'Deleted user',
    });
  });

  it('returns 404 for a missing account and reports hard-delete transaction failures', async () => {
    const app = createApp();
    const { agent: admin } = await createAdminAgent(app);
    const user: MockUser = {
      id: 'hard-delete-failure',
      name: 'Social User',
      email: 'social-delete@example.com',
      passwordHash: '',
      role: 'seeker',
      status: 'Active',
      verified: false,
      emailVerified: true,
      city: '',
      joinedAt: '',
      createdAt: new Date(),
      authProvider: 'google',
      googleId: 'google-delete-id',
      linkedinId: null,
    };
    db.users.set(user.id, user);

    await admin
      .delete('/api/admin/users/does-not-exist')
      .expect(404)
      .then((response) =>
        expect(response.body.error.message).toBe('User not found')
      );

    vi.mocked(prisma.$transaction).mockRejectedValueOnce({ code: 'P2003' });
    const failed = await admin
      .delete(`/api/admin/social-users/${user.id}`)
      .expect(500);
    expect(failed.body.error.message).toContain(
      'related records could not be removed'
    );
    expect(failed.body.error.message).toContain('No changes were committed');
  });

  it('supports full admin controls, prevents self-suspend/delete, invalidates suspended sessions, flags sample transactions, and logs actions', async () => {
    const app = createApp();
    const { agent: admin, user: adminUser } = await createAdminAgent(app);
    const { agent: rec } = await registerAgent(app, 'Rec', 'r@test.in', 'recruiter');
    const { agent: seeker, user: seekerUser } = await registerAgent(app, 'Seeker', 's@test.in', 'seeker');

    const job = (
      await rec.post('/api/jobs').send({
        title: 'Moderated Job',
        company: 'ModCo',
        location: 'Mumbai',
        workMode: 'Remote',
        minSalary: 8,
        maxSalary: 14,
        description: 'Job description for admin moderation.',
      })
    ).body.job;

    const rep = (
      await seeker.post('/api/reports').send({
        jobId: job.id,
        reason: 'Please verify this listing',
      })
    ).body.report;
    const reportReply = await admin
      .post(`/api/admin/reports/${rep.id}/reply`)
      .send({ message: 'Thank you for reporting this listing.' });
    expect(reportReply.status).toBe(200);
    expect(reportReply.body.sent).toBe(true);
    expect(sentAdminEmails).toContainEqual(
      expect.objectContaining({
        to: 's@test.in',
        subject: `Re: ${rep.targetTitle}`,
        text: 'Thank you for reporting this listing.',
      })
    );

    // Self-suspend and self-delete blocked
    const selfSus = await admin.patch(`/api/admin/users/${adminUser.id}/suspend`);
    expect(selfSus.status).toBe(400);
    expect(selfSus.body.error.code).toBe('CANNOT_MODIFY_SELF');
    const selfDel = await admin.delete(`/api/admin/users/${adminUser.id}`);
    expect(selfDel.status).toBe(400);
    expect(selfDel.body.error.code).toBe('CANNOT_MODIFY_SELF');

    const profileBefore = await admin.get(`/api/admin/users/${seekerUser.id}/profile`);
    expect(profileBefore.status).toBe(200);
    expect(profileBefore.body.user.profile.location).toBe('');
    const profileUpdate = await admin
      .patch(`/api/admin/users/${seekerUser.id}/profile`)
      .send({
        name: 'Updated Seeker',
        headline: 'Frontend Engineer',
        location: 'Pune, Maharashtra',
        currentRole: 'Developer',
        skills: ['React', 'TypeScript'],
        openToWork: false,
      });
    expect(profileUpdate.status).toBe(200);
    expect(profileUpdate.body.user.name).toBe('Updated Seeker');
    expect(profileUpdate.body.user.city).toBe('Pune');
    expect(profileUpdate.body.user.profile).toMatchObject({
      headline: 'Frontend Engineer',
      location: 'Pune, Maharashtra',
      currentRole: 'Developer',
      skills: ['React', 'TypeScript'],
      openToWork: false,
    });
    expect(db.users.get(seekerUser.id)?.state).toBe('Maharashtra');

    // Moderate, feature, and delete job
    expect(
      (await admin.patch(`/api/admin/jobs/${job.id}/moderate`).send({ status: 'Paused' })).body.job.moderationStatus
    ).toBe('Paused');
    expect(
      (await admin.patch(`/api/admin/jobs/${job.id}/feature`).send({ featured: true })).body.job.featured
    ).toBe(true);
    expect((await admin.delete(`/api/admin/jobs/${job.id}`)).status).toBe(200);

    // Verify and suspend seeker -> existing session immediately rejected + cannot log in!
    expect(
      (await admin.patch(`/api/admin/users/${seekerUser.id}/verify`)).body.user.verified
    ).toBe(true);
    expect((await seeker.get('/api/auth/me')).status).toBe(200);
    expect(
      (await admin.patch(`/api/admin/users/${seekerUser.id}/suspend`)).body.user.status
    ).toBe('Suspended');
    expect((await seeker.get('/api/auth/me')).status).toBe(403);
    expect(
      (
        await request(app).post('/api/auth/login').send({
          email: 's@test.in',
          password: 'StrongPassword@123',
        })
      ).status
    ).toBe(403);

    // Delete user
    expect((await admin.delete(`/api/admin/users/${seekerUser.id}`)).status).toBe(200);

    // Report status update
    expect(
      (await admin.patch(`/api/admin/reports/${rep.id}/status`).send({ status: 'Resolved' })).body.report.status
    ).toBe('Resolved');
    expect((await admin.delete(`/api/admin/reports/${rep.id}`)).body).toMatchObject({
      deleted: true,
      id: rep.id,
    });
    expect(db.reports.has(rep.id)).toBe(false);
    expect((await admin.delete(`/api/admin/reports/${rep.id}`)).status).toBe(404);

    // Ad banner CRUD (blocks javascript: URLs)
    expect(
      (
        await admin.post('/api/admin/ads').send({
          title: 'Bad Ad',
          linkUrl: 'javascript:alert(1)',
        })
      ).status
    ).toBe(400);
    const ad = (
      await admin.post('/api/admin/ads').send({
        title: 'Promo Banner',
        subtitle: 'Hiring now',
        linkUrl: '/jobs',
      })
    ).body.ad;
    expect((await request(app).get('/api/public')).body.adBanners).toHaveLength(1);
    expect((await admin.patch(`/api/admin/ads/${ad.id}/toggle`)).body.ad.active).toBe(false);
    expect((await request(app).get('/api/public')).body.adBanners).toHaveLength(0);
    expect((await admin.delete(`/api/admin/ads/${ad.id}`)).status).toBe(200);

    // Settings update
    const settingsRes = await admin.patch('/api/admin/settings').send({
      autoApproveJobs: false,
      announcementBanner: 'Scheduled maintenance tonight',
    });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.settings.autoApproveJobs).toBe(false);

    // Real transactions endpoint returns revenue and activePaidPasses (no sample flag)
    const txRes = await admin.get('/api/admin/transactions');
    expect(txRes.status).toBe(200);
    expect(txRes.body.isSampleData).toBeUndefined();
    expect(typeof txRes.body.monthlyRevenuePaise).toBe('number');
    expect(typeof txRes.body.activePaidPasses).toBe('number');
    expect(txRes.body.items).toHaveLength(1);

    // Audit log captured all admin actions
    const logs = (await admin.get('/api/admin/audit-logs')).body.items as MockAudit[];
    const actions = logs.map((l) => l.action);
    expect(actions).toContain('JOB_MODERATE');
    expect(actions).toContain('JOB_FEATURE');
    expect(actions).toContain('JOB_DELETE');
    expect(actions).toContain('USER_VERIFY');
    expect(actions).toContain('USER_PROFILE_UPDATE');
    expect(actions).toContain('USER_SUSPEND');
    expect(actions).toContain('USER_DELETE');
    expect(actions).toContain('REPORT_STATUS_UPDATE');
    expect(actions).toContain('REPORT_REPLY');
    expect(actions).toContain('REPORT_DELETE');
    expect(actions).toContain('AD_CREATE');
    expect(actions).toContain('AD_TOGGLE');
    expect(actions).toContain('AD_DELETE');
    expect(actions).toContain('SETTINGS_UPDATE');
  });

  it('deletes all jobs posted by a recruiter when an admin deletes that recruiter', async () => {
    const app = createApp();
    const { agent: admin } = await createAdminAgent(app);
    const { agent: rec1, user: rec1User } = await registerAgent(
      app,
      'Rec One',
      'rec-del-1@test.in',
      'recruiter'
    );
    const { agent: rec2 } = await registerAgent(
      app,
      'Rec Two',
      'rec-del-2@test.in',
      'recruiter'
    );
    const { agent: seeker } = await registerAgent(
      app,
      'Seeker',
      'seek-del@test.in',
      'seeker'
    );

    const rec1Job = (
      await rec1.post('/api/jobs').send({
        title: 'Rec1 Posted Job',
        company: 'GoneCo',
        location: 'Mumbai',
        workMode: 'Remote',
        minSalary: 6,
        maxSalary: 12,
        description: 'This job should disappear when Rec1 is deleted.',
      })
    ).body.job;
    const rec2Job = (
      await rec2.post('/api/jobs').send({
        title: 'Rec2 Safe Job',
        company: 'StayCo',
        location: 'Pune',
        workMode: 'Hybrid',
        minSalary: 8,
        maxSalary: 14,
        description: 'This job must remain intact.',
      })
    ).body.job;

    await seeker.post(`/api/applications/${rec1Job.id}`);
    expect(db.jobs.has(rec1Job.id)).toBe(true);
    expect(db.applications.size).toBe(1);

    const delRes = await admin.delete(`/api/admin/users/${rec1User.id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body).toEqual({
      deleted: true,
      id: rec1User.id,
      deletedJobsCount: 1,
    });

    expect(db.users.has(rec1User.id)).toBe(false);
    expect(db.jobs.has(rec1Job.id)).toBe(false);
    expect(db.applications.size).toBe(0);
    expect(db.jobs.has(rec2Job.id)).toBe(true);
  });
});
