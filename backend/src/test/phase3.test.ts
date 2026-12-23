import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  JobModerationStatus,
  UserRole,
  UserStatus,
  WorkMode,
} from '@prisma/client';

const sentOtps = new Map<string, string>();

vi.mock('../lib/resend.js', () => ({
  sendOtpEmail: vi.fn(async ({ to, code }: { to: string; code: string }) => {
    sentOtps.set(to, code);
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

interface MockProfile {
  id: string;
  userId: string;
  headline: string;
  bio: string;
  location: string;
  phone: string;
  currentRole: string;
  currentCompany: string;
  summary: string;
  preferredLocations: string[];
  preferredRole: string;
  preferredSalary: string;
  preferredShift: string;
  jobType: string;
  employmentType: string;
  totalExperience: string;
  currentSalary: string;
  noticePeriod: string;
  resumeDownloads: number;
  skills: string[];
  experience: unknown[];
  education: unknown[];
  resumeName: string;
  resumeSize: string;
  resumeUrl: string;
  photoUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  openToWork: boolean;
  updatedAt: Date;
}

interface MockJob {
  id: number;
  title: string;
  company: string;
  companyLogoUrl?: string | null;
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

interface MockSavedJob {
  id: string;
  userId: string;
  jobId: number;
  createdAt: Date;
}

interface MockApplication {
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

interface MockResume {
  id: string;
  userId: string;
  storedName: string;
  displayName: string;
  fileSize: string;
  createdAt: Date;
}

interface MockCompanyLogo {
  id: string;
  mimeType: string;
  data: Uint8Array;
  createdAt: Date;
}

const state = {
  users: new Map<string, MockUser>(),
  otps: new Map<string, MockOtp>(),
  profiles: new Map<string, MockProfile>(),
  resumes: new Map<string, MockResume>(),
  jobs: new Map<number, MockJob>(),
  companyLogos: new Map<string, MockCompanyLogo>(),
  savedJobs: new Map<string, MockSavedJob>(),
  applications: new Map<string, MockApplication>(),
  autoApproveJobs: true,
  nextUserId: 1,
  nextOtpId: 1,
  nextResumeId: 1,
  nextJobId: 1,
  nextCompanyLogoId: 1,
  nextAppId: 1,
  nextSavedId: 1,
  createdFiles: [] as string[],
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

function matchesJobWhere(job: MockJob, where?: Record<string, unknown>): boolean {
  if (!where) return true;
  if (where.moderationStatus && job.moderationStatus !== where.moderationStatus) {
    return false;
  }
  if (where.workMode && job.workMode !== where.workMode) {
    return false;
  }
  if (where.category && typeof where.category === 'object') {
    const eq = (where.category as { equals?: string }).equals;
    if (eq && job.category?.toLowerCase() !== eq.toLowerCase()) return false;
  }
  if (where.experience && typeof where.experience === 'object') {
    const contains = (where.experience as { contains?: string }).contains;
    if (contains && !job.experience.toLowerCase().includes(contains.toLowerCase())) {
      return false;
    }
  }
  if (Array.isArray(where.AND)) {
    for (const cond of where.AND as Record<string, unknown>[]) {
      if (!matchesJobWhere(job, cond)) return false;
    }
  }
  if (Array.isArray(where.OR)) {
    const anyMatch = (where.OR as Record<string, unknown>[]).some((cond) => {
      if (cond.title && typeof cond.title === 'object') {
        const c = (cond.title as { contains?: string }).contains ?? '';
        if (job.title.toLowerCase().includes(c.toLowerCase())) return true;
      }
      if (cond.company && typeof cond.company === 'object') {
        const c = (cond.company as { contains?: string }).contains ?? '';
        if (job.company.toLowerCase().includes(c.toLowerCase())) return true;
      }
      if (cond.description && typeof cond.description === 'object') {
        const c = (cond.description as { contains?: string }).contains ?? '';
        if (job.description.toLowerCase().includes(c.toLowerCase())) return true;
      }
      if (cond.location && typeof cond.location === 'object') {
        const c = (cond.location as { contains?: string }).contains ?? '';
        if (job.location.toLowerCase().includes(c.toLowerCase())) return true;
      }
      if (cond.skills && typeof cond.skills === 'object') {
        const has = (cond.skills as { has?: string }).has ?? '';
        if (job.skills.includes(has)) return true;
      }
      if (cond.workMode && job.workMode === cond.workMode) return true;
      return false;
    });
    if (!anyMatch) return false;
  }
  return true;
}

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    emailOtp: {
      findFirst: vi.fn(
        async ({ where }: { where: { userId: string; usedAt?: null } }) =>
          Array.from(state.otps.values())
            .filter((o) => o.userId === where.userId && (where.usedAt === undefined || o.usedAt === where.usedAt))
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null
      ),
      count: vi.fn(async ({ where }: { where: { userId: string; createdAt?: { gte: Date } } }) =>
        Array.from(state.otps.values()).filter(
          (o) => o.userId === where.userId && (!where.createdAt || o.createdAt >= where.createdAt.gte)
        ).length
      ),
      create: vi.fn(async ({ data }: { data: { userId: string; codeHash: string; expiresAt: Date } }) => {
        const row: MockOtp = {
          id: `otp-${state.nextOtpId++}`,
          ...data,
          attempts: 0,
          lockedAt: null,
          usedAt: null,
          createdAt: new Date(),
        };
        state.otps.set(row.id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockOtp> }) => {
        const updated = { ...state.otps.get(where.id)!, ...data };
        state.otps.set(where.id, updated);
        return updated;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { userId: string; usedAt: null }; data: Partial<MockOtp> }) => {
        let count = 0;
        for (const [id, o] of state.otps.entries()) {
          if (o.userId === where.userId && o.usedAt === null) {
            state.otps.set(id, { ...o, ...data });
            count += 1;
          }
        }
        return { count };
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = state.otps.get(where.id);
        state.otps.delete(where.id);
        return row;
      }),
    },
    platformSetting: {
      findUnique: vi.fn(async () => ({ autoApproveJobs: state.autoApproveJobs })),
    },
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
          if (where.id) row = state.users.get(where.id);
          else if (where.email) {
            for (const u of state.users.values()) {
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
          data: Omit<MockUser, 'id'>;
          select?: Record<string, boolean>;
        }) => {
          const row: MockUser = { id: `usr-${state.nextUserId++}`, ...data };
          state.users.set(row.id, row);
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
          const row = state.users.get(where.id)!;
          const updated = { ...row, ...data };
          state.users.set(where.id, updated);
          return pick(updated as unknown as Record<string, unknown>, select);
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
          const row = state.profiles.get(where.userId);
          return row ? pick(row as unknown as Record<string, unknown>, select) : null;
        }
      ),
      upsert: vi.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: { userId: string };
          create: Partial<MockProfile> & { userId: string };
          update: Partial<MockProfile>;
        }) => {
          const existing = state.profiles.get(where.userId);
          const now = new Date();
          const row: MockProfile = existing
            ? { ...existing, ...update, updatedAt: now }
            : {
                id: `prof-${where.userId}`,
                headline: '',
                bio: '',
                location: '',
                phone: '',
                currentRole: '',
                currentCompany: '',
                summary: '',
                preferredLocations: [],
                preferredRole: '',
                preferredSalary: '',
                preferredShift: '',
                jobType: '',
                employmentType: '',
                totalExperience: '',
                currentSalary: '',
                noticePeriod: '',
                resumeDownloads: 0,
                skills: [],
                experience: [],
                education: [],
                resumeName: '',
                resumeSize: '',
                resumeUrl: '',
                photoUrl: '',
                githubUrl: '',
                linkedinUrl: '',
                portfolioUrl: '',
                openToWork: true,
                ...create,
                updatedAt: now,
              };
          state.profiles.set(where.userId, row);
          return { ...row };
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { userId: string };
          data: { resumeDownloads?: { increment?: number } };
        }) => {
          const row = state.profiles.get(where.userId);
          if (row && data.resumeDownloads?.increment) {
            row.resumeDownloads += data.resumeDownloads.increment;
          }
          return row ? { ...row } : null;
        }
      ),
    },
    userResume: {
      count: vi.fn(async ({ where }: { where: { userId: string } }) =>
        Array.from(state.resumes.values()).filter((r) => r.userId === where.userId).length
      ),
      findMany: vi.fn(
        async ({
          where,
          orderBy,
        }: {
          where: { userId: string };
          orderBy?: { createdAt?: 'asc' | 'desc' };
        }) => {
          const rows = Array.from(state.resumes.values()).filter(
            (r) => r.userId === where.userId
          );
          if (orderBy?.createdAt === 'desc') {
            rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          }
          return rows;
        }
      ),
      findFirst: vi.fn(
        async ({ where }: { where: { id: string; userId: string } }) => {
          const r = state.resumes.get(where.id);
          return r && r.userId === where.userId ? r : null;
        }
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            userId: string;
            storedName: string;
            displayName: string;
            fileSize: string;
          };
        }) => {
          const row: MockResume = {
            id: `res-${state.nextResumeId++}`,
            ...data,
            createdAt: new Date(Date.now() + state.nextResumeId),
          };
          state.resumes.set(row.id, row);
          return row;
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = state.resumes.get(where.id);
        state.resumes.delete(where.id);
        return row;
      }),
      deleteMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        let count = 0;
        for (const [id, r] of state.resumes.entries()) {
          if (r.userId === where.userId) {
            state.resumes.delete(id);
            count += 1;
          }
        }
        return { count };
      }),
    },
    recruiterShortlist: {
      count: vi.fn(async () => 0),
      findMany: vi.fn(async () => []),
    },
    message: {
      count: vi.fn(async () => 0),
      findMany: vi.fn(async () => []),
    },
    job: {
      findMany: vi.fn(
        async ({
          where,
          orderBy,
          skip = 0,
          take = 12,
        }: {
          where?: Record<string, unknown>;
          orderBy?: Record<string, 'asc' | 'desc'>[];
          skip?: number;
          take?: number;
        }) => {
          const list = Array.from(state.jobs.values()).filter((j) =>
            matchesJobWhere(j, where)
          );
          if (orderBy && orderBy.length > 0) {
            list.sort((a, b) => {
              for (const rule of orderBy) {
                const [field, dir] = Object.entries(rule)[0];
                const av = a[field as keyof MockJob];
                const bv = b[field as keyof MockJob];
                if (av === bv) continue;
                const cmp =
                  av instanceof Date && bv instanceof Date
                    ? av.getTime() - bv.getTime()
                    : Number(av) - Number(bv);
                return dir === 'desc' ? -cmp : cmp;
              }
              return 0;
            });
          }
          return list.slice(skip, skip + take).map((j) => ({ ...j }));
        }
      ),
      count: vi.fn(async ({ where }: { where?: Record<string, unknown> }) => {
        return Array.from(state.jobs.values()).filter((j) =>
          matchesJobWhere(j, where)
        ).length;
      }),
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id: number };
          select?: Record<string, boolean>;
        }) => {
          const row = state.jobs.get(where.id);
          return row ? pick(row as unknown as Record<string, unknown>, select) : null;
        }
      ),
      create: vi.fn(async ({ data }: { data: Partial<MockJob> }) => {
        const now = new Date(Date.now() + state.nextJobId);
        const row: MockJob = {
          id: state.nextJobId++,
          title: data.title!,
          company: data.company!,
          companyLogoUrl: data.companyLogoUrl ?? null,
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
        state.jobs.set(row.id, row);
        return { ...row };
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: number }; data: Partial<MockJob> }) => {
          const row = state.jobs.get(where.id)!;
          const updated: MockJob = { ...row, ...data, updatedAt: new Date() };
          state.jobs.set(where.id, updated);
          return { ...updated };
        }
      ),
    },
    companyLogo: {
      create: vi.fn(
        async ({ data }: { data: { mimeType: string; data: Uint8Array } }) => {
          const id = `00000000-0000-4000-8000-${String(
            state.nextCompanyLogoId++
          ).padStart(12, '0')}`;
          const row = { id, ...data, createdAt: new Date() };
          state.companyLogos.set(id, row);
          return row;
        }
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        state.companyLogos.get(where.id) ?? null
      ),
    },
    savedJob: {
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        return Array.from(state.savedJobs.values())
          .filter((s) => s.userId === where.userId)
          .map((s) => ({ ...s, job: { ...state.jobs.get(s.jobId)! } }));
      }),
      upsert: vi.fn(
        async ({
          where,
          create,
        }: {
          where: { userId_jobId: { userId: string; jobId: number } };
          create: { userId: string; jobId: number };
        }) => {
          const key = `${where.userId_jobId.userId}:${where.userId_jobId.jobId}`;
          let row = state.savedJobs.get(key);
          if (!row) {
            row = {
              id: `sav-${state.nextSavedId++}`,
              userId: create.userId,
              jobId: create.jobId,
              createdAt: new Date(),
            };
            state.savedJobs.set(key, row);
          }
          return { ...row };
        }
      ),
      deleteMany: vi.fn(
        async ({ where }: { where: { userId: string; jobId: number } }) => {
          const key = `${where.userId}:${where.jobId}`;
          const existed = state.savedJobs.delete(key);
          return { count: existed ? 1 : 0 };
        }
      ),
    },
    application: {
      count: vi.fn(
        async ({
          where,
        }: {
          where: { userId?: string; status?: { in?: string[] } };
        }) => {
          return Array.from(state.applications.values()).filter((a) => {
            if (where.userId && a.userId !== where.userId) return false;
            if (where.status?.in && !where.status.in.includes(a.status)) {
              return false;
            }
            return true;
          }).length;
        }
      ),
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: { userId: string; status?: { in?: string[] } };
        }) => {
          return Array.from(state.applications.values())
            .filter((a) => {
              if (a.userId !== where.userId) return false;
              if (where.status?.in && !where.status.in.includes(a.status)) {
                return false;
              }
              return true;
            })
            .map((a) => ({ ...a, job: { ...state.jobs.get(a.jobId)! } }));
        }
      ),
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { userId_jobId: { userId: string; jobId: number } };
          select?: Record<string, boolean>;
        }) => {
          const key = `${where.userId_jobId.userId}:${where.userId_jobId.jobId}`;
          const row = state.applications.get(key);
          return row ? pick(row as unknown as Record<string, unknown>, select) : null;
        }
      ),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { userId: string; job?: { recruiterId?: string } };
        }) => {
          for (const app of state.applications.values()) {
            if (app.userId !== where.userId) continue;
            const job = state.jobs.get(app.jobId);
            if (!where.job?.recruiterId || job?.recruiterId === where.job.recruiterId) {
              return { id: app.id };
            }
          }
          return null;
        }
      ),
      create: vi.fn(async ({ data }: { data: Omit<MockApplication, 'id' | 'createdAt' | 'updatedAt'> }) => {
        const key = `${data.userId}:${data.jobId}`;
        const now = new Date();
        const row: MockApplication = {
          id: `app-${state.nextAppId++}`,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        state.applications.set(key, row);
        return { ...row };
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        for (const [key, val] of state.applications.entries()) {
          if (val.id === where.id) {
            state.applications.delete(key);
            return val;
          }
        }
        throw new Error('Not found');
      }),
    },
  },
}));

import { createApp } from '../app.js';
import { PHOTOS_DIR, RESUMES_DIR } from '../lib/fileValidation.js';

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
    for (const u of state.users.values()) {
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

describe('Phase 3 - Jobs, Saved Jobs, Applications, Profile & Uploads', () => {
  beforeEach(() => {
    state.users.clear();
    state.otps.clear();
    sentOtps.clear();
    state.profiles.clear();
    state.resumes.clear();
    state.nextResumeId = 1;
    state.jobs.clear();
    state.companyLogos.clear();
    state.savedJobs.clear();
    state.applications.clear();
    state.autoApproveJobs = true;
    state.nextUserId = 1;
    state.nextOtpId = 1;
    state.nextJobId = 1;
    state.nextCompanyLogoId = 1;
    state.nextAppId = 1;
    state.nextSavedId = 1;
  });

  afterAll(async () => {
    for (const file of state.createdFiles) {
      await fs.unlink(file).catch(() => {});
    }
  });

  it('lists only Live jobs publicly with search, filter, sort and pagination', async () => {
    const app = createApp();
    const { agent: rec } = await registerAgent(app, 'Rec 1', 'rec1@test.in', 'recruiter');
    const recRow = Array.from(state.users.values()).find((u) => u.email === 'rec1@test.in')! as MockUser & {
      plan?: string;
      planExpiresAt?: Date;
    };
    recRow.plan = 'recruiter_pass';
    recRow.planExpiresAt = new Date(Date.now() + 86_400_000);

    await rec.post('/api/jobs').send({
      title: 'React Frontend Engineer',
      company: 'Alpha Corp',
      location: 'Mumbai',
      workMode: 'Remote',
      minSalary: 8,
      maxSalary: 14,
      skills: ['React', 'TypeScript'],
      description: 'Build modern React web apps for customers.',
    });
    await rec.post('/api/jobs').send({
      title: 'Backend Node Engineer',
      company: 'Beta Labs',
      location: 'Bengaluru',
      workMode: 'Hybrid',
      minSalary: 16,
      maxSalary: 28,
      skills: ['Node.js', 'PostgreSQL'],
      description: 'Build scalable Express APIs and databases.',
    });
    // Create a Pending job (not Live)
    state.autoApproveJobs = false;
    const pendingRes = await rec.post('/api/jobs').send({
      title: 'Secret Pending Role',
      company: 'Gamma Inc',
      location: 'Pune',
      workMode: 'On-site',
      minSalary: 20,
      maxSalary: 30,
      description: 'This role should not appear in public lists.',
    });
    expect(pendingRes.body.job.moderationStatus).toBe('Pending');

    // Public list hides Pending
    const listAll = await request(app).get('/api/jobs');
    expect(listAll.status).toBe(200);
    expect(listAll.body.items).toHaveLength(2);
    expect(listAll.body.pagination.total).toBe(2);

    // Search
    const search = await request(app).get('/api/jobs?q=React');
    expect(search.body.items).toHaveLength(1);
    expect(search.body.items[0].title).toBe('React Frontend Engineer');

    // Filter
    const hybrid = await request(app).get('/api/jobs?workMode=Hybrid');
    expect(hybrid.body.items).toHaveLength(1);
    expect(hybrid.body.items[0].workMode).toBe('Hybrid');

    // Sort by salary desc
    const sorted = await request(app).get('/api/jobs?sort=salary-desc');
    expect(sorted.body.items[0].title).toBe('Backend Node Engineer');

    // Pagination
    const paged = await request(app).get('/api/jobs?page=2&limit=1');
    expect(paged.body.items).toHaveLength(1);
    expect(paged.body.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
    });

    // Pending job hidden from public detail (404), visible to owner (200)
    const pendingId = pendingRes.body.job.id;
    expect((await request(app).get(`/api/jobs/${pendingId}`)).status).toBe(404);
    expect((await rec.get(`/api/jobs/${pendingId}`)).status).toBe(200);
  });

  it('personalizes job recommendations, excludes applied jobs, and falls back for empty profiles', async () => {
    const app = createApp();
    const { agent: recruiter } = await registerAgent(
      app,
      'Recommendation Recruiter',
      'recommendation-recruiter@test.in',
      'recruiter'
    );
    const recruiterRow = Array.from(state.users.values()).find(
      (user) => user.email === 'recommendation-recruiter@test.in'
    )! as MockUser & { plan?: string; planExpiresAt?: Date };
    recruiterRow.plan = 'recruiter_pass';
    recruiterRow.planExpiresAt = new Date(Date.now() + 86_400_000);

    const jobs = [
      {
        title: 'React Frontend Engineer',
        location: 'Mumbai',
        workMode: 'Remote',
        experience: '1–3 yrs',
        skills: ['React', 'JavaScript', 'CSS'],
      },
      {
        title: 'Applied React Frontend Developer',
        location: 'Mumbai',
        workMode: 'Remote',
        experience: '1–3 yrs',
        skills: ['React', 'JavaScript', 'CSS'],
      },
      {
        title: 'Mechanical Production Engineer',
        location: 'Pune',
        workMode: 'On-site',
        experience: '3–6 yrs',
        skills: ['AutoCAD', 'SolidWorks'],
      },
      {
        title: 'Backend Node Engineer',
        location: 'Bengaluru',
        workMode: 'Hybrid',
        experience: '2–5 yrs',
        skills: ['Node.js', 'PostgreSQL'],
      },
      {
        title: 'Web UI Developer',
        location: 'Mumbai',
        workMode: 'Remote',
        experience: '1–3 yrs',
        skills: ['HTML', 'CSS'],
      },
    ] as const;
    const postedJobs: Array<{ id: number; title: string }> = [];
    for (const job of jobs) {
      const response = await recruiter.post('/api/jobs').send({
        ...job,
        company: 'Recommendation Test Co',
        minSalary: 8,
        maxSalary: 15,
        description: `${job.title} role building products for our team.`,
      });
      expect(response.status).toBe(201);
      postedJobs.push(response.body.job as { id: number; title: string });
    }
    postedJobs.forEach((job, index) => {
      state.jobs.get(job.id)!.createdAt = new Date(Date.UTC(2025, 0, index + 1));
    });

    const { agent: seeker, user: seekerUser } = await registerAgent(
      app,
      'Recommendation Seeker',
      'recommendation-seeker@test.in',
      'seeker'
    );
    state.applications.set(`${seekerUser.id}:${postedJobs[1].id}`, {
      id: 'applied-job',
      userId: seekerUser.id,
      jobId: postedJobs[1].id,
      status: 'Applied',
      stepIndex: 0,
      appliedDate: new Date().toISOString(),
      note: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect((await request(app).get('/api/jobs/recommended')).status).toBe(401);
    expect((await recruiter.get('/api/jobs/recommended')).status).toBe(403);

    const emptyProfileResponse = await seeker.get('/api/jobs/recommended?limit=2');
    expect(emptyProfileResponse.status).toBe(200);
    expect(emptyProfileResponse.body.personalized).toBe(false);
    expect(emptyProfileResponse.body.items[0].title).toBe(
      'Web UI Developer'
    );
    expect(
      emptyProfileResponse.body.items.some(
        (job: { id: number }) => job.id === postedJobs[1].id
      )
    ).toBe(false);

    const frontendProfile = await seeker.patch('/api/profile').send({
      headline: 'Frontend Developer',
      skills: [' React ', 'JavaScript', 'CSS'],
      totalExperience: '2 years',
      preferredLocations: ['Mumbai'],
      jobType: 'Remote',
    });
    expect(frontendProfile.status).toBe(200);

    const frontendRecommendations = await seeker.get(
      '/api/jobs/recommended?limit=2'
    );
    expect(frontendRecommendations.body.personalized).toBe(true);
    expect(frontendRecommendations.body.items[0].title).toBe(
      'React Frontend Engineer'
    );
    expect(frontendRecommendations.body.items[0].matchScore).toBeGreaterThan(75);
    expect(frontendRecommendations.body.items[0].matchedSkills).toEqual([
      'React',
      'JavaScript',
      'CSS',
    ]);
    expect(frontendRecommendations.body.items[0].isRecommended).toBe(true);
    expect(
      frontendRecommendations.body.items.some(
        (job: { id: number }) => job.id === postedJobs[1].id
      )
    ).toBe(false);

    const mechanicalProfile = await seeker.patch('/api/profile').send({
      headline: 'Mechanical Engineer',
      skills: ['AutoCAD', 'SolidWorks'],
      totalExperience: '5 years',
      preferredLocations: ['Pune'],
      jobType: 'On-site',
    });
    expect(mechanicalProfile.status).toBe(200);

    const mechanicalRecommendations = await seeker.get(
      '/api/jobs/recommended?limit=2'
    );
    expect(mechanicalRecommendations.body.items[0].title).toBe(
      'Mechanical Production Engineer'
    );
    expect(mechanicalRecommendations.body.items[0].matchedSkills).toEqual([
      'AutoCAD',
      'SolidWorks',
    ]);
  });

  it('accepts and serves persistent company logos for job updates', async () => {
    const app = createApp();
    const { agent: recruiter } = await registerAgent(
      app,
      'Logo Recruiter',
      'logo-recruiter@test.in',
      'recruiter'
    );
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lWQAAAAASUVORK5CYII=',
      'base64'
    );

    const upload = await recruiter
      .post('/api/jobs/company-logo')
      .attach('logo', png, { filename: 'company.png', contentType: 'image/png' });
    expect(upload.status).toBe(201);
    expect(upload.body.url).toMatch(/^\/api\/jobs\/company-logo\//);

    const image = await request(app)
      .get(upload.body.url)
      .set('Origin', 'http://localhost:5173');
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toContain('image/png');
    expect(image.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(image.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173'
    );
    expect(image.body).toEqual(png);

    const posted = await recruiter.post('/api/jobs').send({
      title: 'Logo Test Role',
      company: 'Logo Test Co',
      location: 'Mumbai',
      workMode: 'Remote',
      minSalary: 8,
      maxSalary: 12,
      description: 'A role used to verify company logo updates.',
    });
    const jobId = posted.body.job.id;
    const updated = await recruiter
      .patch(`/api/jobs/${jobId}`)
      .send({ companyLogoUrl: upload.body.url });
    expect(updated.status).toBe(200);
    expect(updated.body.job.companyLogoUrl).toBe(upload.body.url);

    const removed = await recruiter
      .patch(`/api/jobs/${jobId}`)
      .send({ companyLogoUrl: '' });
    expect(removed.status).toBe(200);
    expect(removed.body.job.companyLogoUrl).toBeNull();
  });

  it('enforces recruiter-only posting and owner-only edit/close, ignoring spoofed recruiterId', async () => {
    const app = createApp();
    const { agent: seeker } = await registerAgent(app, 'Seeker', 's@test.in', 'seeker');
    const { agent: rec1, user: u1 } = await registerAgent(app, 'Rec 1', 'r1@test.in', 'recruiter');
    const { agent: rec2 } = await registerAgent(app, 'Rec 2', 'r2@test.in', 'recruiter');

    // Seeker cannot post
    const seekerPost = await seeker.post('/api/jobs').send({
      title: 'Unauthorized Job',
      company: 'Fake Co',
      location: 'Mumbai',
      workMode: 'Remote',
      minSalary: 5,
      maxSalary: 10,
      description: 'Should be rejected for seekers.',
    });
    expect(seekerPost.status).toBe(403);

    // Rec1 posts with spoofed recruiterId
    const postRes = await rec1.post('/api/jobs').send({
      title: 'Legit Role',
      company: 'KiteStack',
      location: 'Mumbai',
      workMode: 'On-site',
      minSalary: 10,
      maxSalary: 16,
      recruiterId: 'spoofed-id',
      description: 'Valid recruiter job listing description.',
    });
    expect(postRes.status).toBe(201);
    expect(postRes.body.job.recruiterId).toBe(u1.id);
    expect(postRes.body.job.workMode).toBe('On-site');

    const jobId = postRes.body.job.id;

    // Non-owner cannot edit or close
    expect(
      (await rec2.patch(`/api/jobs/${jobId}`).send({ title: 'Hacked Title' })).status
    ).toBe(403);
    expect((await rec2.post(`/api/jobs/${jobId}/close`)).status).toBe(403);

    // Owner can edit
    const editRes = await rec1
      .patch(`/api/jobs/${jobId}`)
      .send({ title: 'Updated Legit Role', maxSalary: 20 });
    expect(editRes.status).toBe(200);
    expect(editRes.body.job.title).toBe('Updated Legit Role');
    expect(editRes.body.job.salary).toBe('₹10–20 LPA');

    // Invalid salary range rejected
    const badRange = await rec1.patch(`/api/jobs/${jobId}`).send({ minSalary: 50 });
    expect(badRange.status).toBe(400);

    // Owner can close
    const closeRes = await rec1.post(`/api/jobs/${jobId}/close`);
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.job.moderationStatus).toBe('Paused');
    expect((await request(app).get('/api/jobs')).body.items).toHaveLength(0);
  });

  it('handles saved jobs and applications with duplicate and non-live blocks', async () => {
    const app = createApp();
    const { agent: rec } = await registerAgent(app, 'Rec', 'rec@test.in', 'recruiter');
    const { agent: s1 } = await registerAgent(app, 'Seeker 1', 's1@test.in', 'seeker');
    const { agent: s2 } = await registerAgent(app, 'Seeker 2', 's2@test.in', 'seeker');

    const liveJob = (
      await rec.post('/api/jobs').send({
        title: 'Live Job',
        company: 'LiveCo',
        location: 'Mumbai',
        workMode: 'Remote',
        minSalary: 6,
        maxSalary: 12,
        description: 'Open for applications right now.',
      })
    ).body.job;

    const closedJob = (
      await rec.post('/api/jobs').send({
        title: 'Soon Closed Job',
        company: 'OldCo',
        location: 'Pune',
        workMode: 'Hybrid',
        minSalary: 6,
        maxSalary: 10,
        description: 'Will be closed before applying.',
      })
    ).body.job;
    await rec.post(`/api/jobs/${closedJob.id}/close`);

    // Saved jobs
    expect((await rec.get('/api/saved-jobs')).status).toBe(403);
    expect((await s1.post(`/api/saved-jobs/${closedJob.id}`)).status).toBe(400);
    expect((await s1.post(`/api/saved-jobs/${liveJob.id}`)).status).toBe(201);
    expect((await s1.get('/api/saved-jobs')).body.savedJobIds).toEqual([liveJob.id]);
    expect((await s2.get('/api/saved-jobs')).body.savedJobIds).toEqual([]);
    expect((await s1.delete(`/api/saved-jobs/${liveJob.id}`)).status).toBe(200);
    expect((await s1.get('/api/saved-jobs')).body.savedJobIds).toEqual([]);

    // Applications
    expect((await s1.post(`/api/applications/${closedJob.id}`)).status).toBe(400);
    expect((await s1.post(`/api/applications/${liveJob.id}`)).status).toBe(201);
    // Duplicate blocked
    const dup = await s1.post(`/api/applications/${liveJob.id}`);
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('ALREADY_APPLIED');

    // Isolation between seekers
    expect((await s1.get('/api/applications')).body.items).toHaveLength(1);
    expect((await s2.get('/api/applications')).body.items).toHaveLength(0);
    expect((await s2.delete(`/api/applications/${liveJob.id}`)).status).toBe(404);

    // Withdraw own application
    expect((await s1.delete(`/api/applications/${liveJob.id}`)).status).toBe(200);
    expect((await s1.get('/api/applications')).body.items).toHaveLength(0);
  });

  it('allows updating only own profile and validates URLs', async () => {
    const app = createApp();
    const { agent: s1 } = await registerAgent(app, 'Seeker 1', 'p1@test.in', 'seeker');
    const { agent: s2 } = await registerAgent(app, 'Seeker 2', 'p2@test.in', 'seeker');

    const badUrl = await s1.put('/api/profile').send({
      links: { portfolio: 'javascript:alert(1)' },
    });
    expect(badUrl.status).toBe(400);

    const upd = await s1.put('/api/profile').send({
      name: 'Seeker One Updated',
      headline: 'TypeScript Engineer',
      currentRole: 'Full Stack Developer',
      currentCompany: 'MileHunt Labs',
      summary: 'Building fast web apps.',
      preferredLocations: ['Mumbai', 'Remote'],
      preferredRole: 'Senior Frontend Engineer',
      preferredSalary: '1800000',
      preferredShift: 'Day',
      jobType: 'Permanent',
      employmentType: 'Full Time',
      totalExperience: '3 Years',
      currentSalary: '1200000',
      noticePeriod: '30 Days',
      skills: ['React', 'Node.js'],
      links: { github: 'https://github.com/seeker1' },
      userId: 'spoofed',
      role: 'admin',
    });
    expect(upd.status).toBe(200);
    expect(upd.body.profile.name).toBe('Seeker One Updated');
    expect(upd.body.profile.headline).toBe('TypeScript Engineer');
    expect(upd.body.profile.currentRole).toBe('Full Stack Developer');
    expect(upd.body.profile.preferredLocations).toEqual(['Mumbai', 'Remote']);
    expect(upd.body.profile.recruiterStats).toEqual({
      resumeDownloads: 0,
      profileBookmarked: 0,
      profileShortlisted: 0,
    });

    // Seeker 2's profile is untouched
    const s2Prof = await s2.get('/api/profile');
    expect(s2Prof.body.profile.headline).toBe('');
  });

  it('validates real file types, size <= 2 MB, random names, and protects resume downloads', async () => {
    const app = createApp();
    const { agent: recOwner } = await registerAgent(app, 'Owner Rec', 'owner@test.in', 'recruiter');
    const { agent: recOther } = await registerAgent(app, 'Other Rec', 'other@test.in', 'recruiter');
    const { agent: seeker, user: seekerUser } = await registerAgent(app, 'Applicant', 'app@test.in', 'seeker');
    const { agent: stranger } = await registerAgent(app, 'Stranger', 'str@test.in', 'seeker');

    const job = (
      await recOwner.post('/api/jobs').send({
        title: 'Security Tester',
        company: 'SafeCo',
        location: 'Mumbai',
        workMode: 'Remote',
        minSalary: 10,
        maxSalary: 15,
        description: 'Test upload and permission security.',
      })
    ).body.job;

    // Fake PNG rejected
    const fakePng = await seeker
      .post('/api/profile/photo')
      .attach('photo', Buffer.from('not really a png file'), 'evil.png');
    expect(fakePng.status).toBe(400);
    expect(fakePng.body.error.code).toBe('INVALID_FILE_TYPE');

    // Oversized photo (> 2 MB) rejected
    const bigBuf = Buffer.alloc(2 * 1024 * 1024 + 10, 0xaa);
    const tooBig = await seeker
      .post('/api/profile/photo')
      .attach('photo', bigBuf, 'big.png');
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.error.code).toBe('FILE_TOO_LARGE');

    // Valid PNG magic bytes accepted with random UUID filename
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const photoRes = await seeker
      .post('/api/profile/photo')
      .attach('photo', validPng, 'avatar.png');
    expect(photoRes.status).toBe(201);
    expect(photoRes.body.photoUrl).toMatch(
      /^\/api\/profile\/photo\/[0-9a-f-]{36}\.png$/
    );
    state.createdFiles.push(
      path.join(PHOTOS_DIR, path.basename(photoRes.body.photoUrl))
    );

    const getPhoto = await request(app).get(photoRes.body.photoUrl);
    expect(getPhoto.status).toBe(200);
    expect(getPhoto.headers['x-content-type-options']).toBe('nosniff');

    // Path traversal blocked on photo route
    expect(
      (await request(app).get('/api/profile/photo/..%2F..%2Fpackage.json')).status
    ).toBe(404);

    // Fake PDF rejected
    const fakePdf = await seeker
      .post('/api/profile/resume')
      .attach('resume', Buffer.from('<script>alert(1)</script>'), 'cv.pdf');
    expect(fakePdf.status).toBe(400);
    expect(fakePdf.body.error.code).toBe('INVALID_FILE_TYPE');

    // Valid PDF magic bytes accepted
    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
    const resumeRes = await seeker
      .post('/api/profile/resume')
      .attach('resume', validPdf, 'my_resume.pdf');
    expect(resumeRes.status).toBe(201);
    expect(resumeRes.body.hasResume).toBe(true);
    const storedResumeFilename = state.profiles.get(seekerUser.id)!.resumeUrl;
    expect(storedResumeFilename).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(storedResumeFilename).not.toContain('my_resume');
    state.createdFiles.push(path.join(RESUMES_DIR, storedResumeFilename));

    // Resume access before application: owner OK, stranger 403, both recruiters 403, unauth 401
    expect(
      (await request(app).get(`/api/profile/resumes/${seekerUser.id}`)).status
    ).toBe(401);
    expect(
      (await seeker.get(`/api/profile/resumes/${seekerUser.id}`)).status
    ).toBe(200);
    expect(
      (await stranger.get(`/api/profile/resumes/${seekerUser.id}`)).status
    ).toBe(403);
    expect(
      (await recOwner.get(`/api/profile/resumes/${seekerUser.id}`)).status
    ).toBe(403);
    expect(
      (await recOther.get(`/api/profile/resumes/${seekerUser.id}`)).status
    ).toBe(403);

    // After applying to recOwner's job: recOwner OK (with attachment & nosniff), recOther still 403!
    await seeker.post(`/api/applications/${job.id}`);
    const ownerDl = await recOwner.get(`/api/profile/resumes/${seekerUser.id}`);
    expect(ownerDl.status).toBe(200);
    expect(ownerDl.headers['x-content-type-options']).toBe('nosniff');
    expect(ownerDl.headers['content-disposition']).toContain('attachment;');
    expect(
      (await recOther.get(`/api/profile/resumes/${seekerUser.id}`)).status
    ).toBe(403);

    // Upload a second resume (multiple resumes supported) and delete the first cleanly
    const secondRes = await seeker
      .post('/api/profile/resume')
      .attach('resume', validPdf, 'portfolio_cv.pdf');
    expect(secondRes.status).toBe(201);
    expect(secondRes.body.resumes).toHaveLength(2);
    const secondStored = state.profiles.get(seekerUser.id)!.resumeUrl;
    state.createdFiles.push(path.join(RESUMES_DIR, secondStored));

    const firstId = resumeRes.body.resume.id as string;
    const secondId = secondRes.body.resume.id as string;
    expect(
      (await stranger.delete(`/api/profile/resumes/${firstId}`)).status
    ).toBe(404);

    const delSecond = await seeker.delete(`/api/profile/resumes/${secondId}`);
    expect(delSecond.status).toBe(200);
    expect(delSecond.body.resumes).toHaveLength(1);
    expect(delSecond.body.resumes[0].id).toBe(firstId);
    expect(delSecond.body.hasResume).toBe(true);

    // Recruiter can also upload and delete their own CV
    const recResume = await recOwner
      .post('/api/profile/resume')
      .attach('resume', validPdf, 'recruiter_cv.pdf');
    expect(recResume.status).toBe(201);
    state.createdFiles.push(
      path.join(RESUMES_DIR, state.profiles.get((await recOwner.get('/api/auth/me')).body.user.id)!.resumeUrl)
    );
    const recDel = await recOwner.delete(
      `/api/profile/resumes/${recResume.body.resume.id}`
    );
    expect(recDel.status).toBe(200);
    expect(recDel.body.hasResume).toBe(false);
  });
});
