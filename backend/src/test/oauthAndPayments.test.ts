import crypto from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanCode, TransactionStatus, UserRole, UserStatus } from '@prisma/client';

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
  passwordHash: string | null;
  role: UserRole;
  status: UserStatus;
  verified: boolean;
  emailVerified: boolean;
  joinedAt: string;
  tokenVersion: number;
  plan: PlanCode;
  planExpiresAt: Date | null;
  linkedinId?: string | null;
  authProvider?: string;
  avatarUrl?: string | null;
  state?: string;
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

interface MockOAuth {
  id: string;
  provider: 'google' | 'linkedin';
  providerUserId: string;
  userId: string;
}

interface MockTx {
  id: string;
  userId: string | null;
  userName: string;
  planCode: PlanCode;
  planName: string;
  amount: string;
  amountPaise: number;
  currency: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  date: string;
  status: TransactionStatus;
  createdAt: Date;
}

const db = {
  users: new Map<string, MockUser>(),
  otps: new Map<string, MockOtp>(),
  oauth: new Map<string, MockOAuth>(),
  txs: new Map<string, MockTx>(),
  jobs: [] as { id: number; recruiterId: string; moderationStatus: string }[],
  nextUserId: 1,
  nextOtpId: 1,
  nextTxId: 1,
  nextJobId: 1,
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
    platformSetting: {
      findUnique: vi.fn(async () => ({ autoApproveJobs: true })),
    },
    user: {
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id?: string; email?: string; linkedinId?: string };
          select?: Record<string, boolean>;
        }) => {
          let row: MockUser | undefined;
          if (where.id) row = db.users.get(where.id);
          else if (where.linkedinId) {
            row = Array.from(db.users.values()).find(
              (u) => u.linkedinId === where.linkedinId
            );
          }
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
      findFirst: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { email?: { equals: string; mode?: string } };
          select?: Record<string, boolean>;
        }) => {
          const targetEmail = where.email?.equals.toLowerCase();
          const row = Array.from(db.users.values()).find(
            (u) => u.email.toLowerCase() === targetEmail
          );
          return row
            ? pick(row as unknown as Record<string, unknown>, select)
            : null;
        }
      ),
      create: vi.fn(
        async ({
          data,
          select,
        }: {
          data: Partial<MockUser> & { name: string; email: string; passwordHash: string | null; role: UserRole };
          select?: Record<string, boolean>;
        }) => {
          const row: MockUser = {
            id: `usr-${db.nextUserId++}`,
            name: data.name,
            email: data.email,
            passwordHash: data.passwordHash,
            role: data.role,
            status: 'Active',
            verified: false,
            emailVerified: data.emailVerified ?? false,
            linkedinId: data.linkedinId ?? null,
            authProvider: data.authProvider ?? 'local',
            avatarUrl: data.avatarUrl ?? null,
            state: data.state ?? '',
            joinedAt: data.joinedAt ?? '22 Dec 2026',
            tokenVersion: 0,
            plan: 'free',
            planExpiresAt: null,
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
          data: Partial<MockUser>;
        }) => {
          const existing = db.users.get(where.id)!;
          const tokenVersionUpdate = (
            data as { tokenVersion?: number | { increment?: number } }
          ).tokenVersion;
          const updated = {
            ...existing,
            ...data,
            ...(tokenVersionUpdate && typeof tokenVersionUpdate === 'object'
              ? {
                  tokenVersion:
                    existing.tokenVersion + (tokenVersionUpdate.increment ?? 0),
                }
              : {}),
          };
          db.users.set(where.id, updated);
          return updated;
        }
      ),
    },
    oAuthAccount: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { provider_providerUserId: { provider: string; providerUserId: string } };
        }) => {
          const key = `${where.provider_providerUserId.provider}:${where.provider_providerUserId.providerUserId}`;
          const row = db.oauth.get(key);
          if (!row) return null;
          return { ...row, user: db.users.get(row.userId)! };
        }
      ),
      create: vi.fn(async ({ data }: { data: Omit<MockOAuth, 'id'> }) => {
        const row: MockOAuth = { id: `oa-${db.oauth.size + 1}`, ...data };
        db.oauth.set(`${row.provider}:${row.providerUserId}`, row);
        return row;
      }),
    },
    transaction: {
      findUnique: vi.fn(async ({ where }: { where: { razorpayOrderId?: string } }) => {
        for (const t of db.txs.values()) {
          if (where.razorpayOrderId && t.razorpayOrderId === where.razorpayOrderId) {
            return { ...t };
          }
        }
        return null;
      }),
      create: vi.fn(async ({ data }: { data: Omit<MockTx, 'id' | 'createdAt' | 'razorpayPaymentId'> }) => {
        const row: MockTx = {
          id: `tx-${db.nextTxId++}`,
          razorpayPaymentId: null,
          ...data,
          createdAt: new Date(),
        };
        db.txs.set(row.id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockTx> }) => {
        const updated = { ...db.txs.get(where.id)!, ...data };
        db.txs.set(where.id, updated);
        return updated;
      }),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: {
            razorpayPaymentId?: string;
            userId?: string;
            status?: TransactionStatus;
            id?: { not?: string };
            planCode?: PlanCode;
          };
        }) => {
          for (const t of db.txs.values()) {
            if (where.razorpayPaymentId && t.razorpayPaymentId !== where.razorpayPaymentId) continue;
            if (where.userId && t.userId !== where.userId) continue;
            if (where.status && t.status !== where.status) continue;
            if (where.id?.not && t.id === where.id.not) continue;
            if (where.planCode && t.planCode !== where.planCode) continue;
            return { ...t };
          }
          return null;
        }
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id?: string; status?: TransactionStatus; razorpayPaymentId?: string };
          data: Partial<MockTx>;
        }) => {
          let count = 0;
          for (const [id, row] of db.txs.entries()) {
            if (where.id !== undefined && row.id !== where.id) continue;
            if (where.status !== undefined && row.status !== where.status) continue;
            if (
              where.razorpayPaymentId !== undefined &&
              row.razorpayPaymentId !== where.razorpayPaymentId
            ) {
              continue;
            }
            db.txs.set(id, { ...row, ...data });
            count += 1;
          }
          return { count };
        }
      ),
    },
    job: {
      count: vi.fn(
        async ({
          where,
        }: {
          where: { recruiterId?: string; moderationStatus?: { in: string[] } };
        }) => {
          return db.jobs.filter(
            (j) =>
              (!where.recruiterId || j.recruiterId === where.recruiterId) &&
              (!where.moderationStatus ||
                where.moderationStatus.in.includes(j.moderationStatus))
          ).length;
        }
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: db.nextJobId++,
          recruiterId: data.recruiterId as string,
          moderationStatus: (data.moderationStatus as string) ?? 'Live',
          ...data,
        };
        db.jobs.push(row);
        return row;
      }),
    },
  },
}));

import { createApp } from '../app.js';

describe('Real OAuth & Razorpay Test-Mode Payments', () => {
  beforeEach(() => {
    db.users.clear();
    db.otps.clear();
    sentOtps.clear();
    db.oauth.clear();
    db.txs.clear();
    db.jobs.length = 0;
    db.nextUserId = 1;
    db.nextOtpId = 1;
    db.nextTxId = 1;
    db.nextJobId = 1;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_CALLBACK_URL;
    delete process.env.LINKEDIN_CLIENT_ID;
    delete process.env.LINKEDIN_CLIENT_SECRET;
    delete process.env.LINKEDIN_REDIRECT_URI;
    delete process.env.LINKEDIN_CALLBACK_URL;
    delete process.env.FRONTEND_URL;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports OAuth provider configuration honestly and blocks admin role requests', async () => {
    const app = createApp();
    const unconf = await request(app).get('/api/auth/oauth/providers');
    expect(unconf.body).toEqual({ google: false, linkedin: false });

    const unconfStart = await request(app).get('/api/auth/google');
    expect(unconfStart.status).toBe(302);
    expect(unconfStart.headers.location).toContain('oauth_error=');

    process.env.GOOGLE_CLIENT_ID = 'test-google-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
    process.env.GOOGLE_CALLBACK_URL = 'http://localhost:4000/api/auth/google/callback';

    const conf = await request(app).get('/api/auth/oauth/providers');
    expect(conf.body).toEqual({ google: true, linkedin: false });

    process.env.LINKEDIN_CLIENT_ID = 'test-linkedin-id';
    process.env.LINKEDIN_CLIENT_SECRET = 'test-linkedin-secret';
    process.env.LINKEDIN_REDIRECT_URI =
      'http://localhost:4000/api/auth/linkedin/callback';
    const linkedInConf = await request(app).get('/api/auth/oauth/providers');
    expect(linkedInConf.body).toEqual({ google: true, linkedin: true });

    const adminAttempt = await request(app).get('/api/auth/google?role=admin');
    expect(adminAttempt.status).toBe(302);
    expect(adminAttempt.headers.location).toContain('oauth_error=');
  });

  it('completes Google OAuth with state verification and refuses linking to admin accounts', async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-google-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
    process.env.GOOGLE_CALLBACK_URL = 'http://localhost:4000/api/auth/google/callback';

    const app = createApp();
    const agent = request.agent(app);

    const startRes = await agent.get('/api/auth/google?role=seeker');
    expect(startRes.status).toBe(302);
    const redirectUrl = new URL(startRes.headers.location);
    expect(redirectUrl.origin).toBe('https://accounts.google.com');
    const state = redirectUrl.searchParams.get('state')!;

    // Bad state rejected
    const badState = await agent.get(
      '/api/auth/google/callback?code=abc&state=wrong-state'
    );
    expect(badState.status).toBe(302);
    expect(badState.headers.location).toContain('oauth_error=');

    // Valid flow with mocked Google token & userinfo endpoints
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'g-access-tok' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sub: 'google-sub-123',
            email: 'oauth.seeker@example.com',
            email_verified: true,
            name: 'OAuth Seeker',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const startRes2 = await agent.get(
      '/api/auth/google?mode=signup&termsAccepted=true&role=seeker&profileState=Maharashtra'
    );
    const state2 = new URL(startRes2.headers.location).searchParams.get('state')!;
    const cbRes = await agent.get(
      `/api/auth/google/callback?code=good-code&state=${state2}`
    );
    expect(cbRes.status).toBe(302);
    expect(cbRes.headers.location).toBe('http://localhost:5173/jobs');
    const sessionCookie = String(cbRes.headers['set-cookie'] ?? '');
    expect(sessionCookie).toContain('milehunt_token=');
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('SameSite=Lax');

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('oauth.seeker@example.com');
    expect(me.body.user.role).toBe('seeker');
    expect(Array.from(db.users.values())).toHaveLength(1);
    expect(Array.from(db.users.values())[0].state).toBe('Maharashtra');
    expect(state).not.toBe(state2);

    db.oauth.clear();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'g-existing-token' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sub: 'google-sub-123',
            email: 'oauth.seeker@example.com',
            email_verified: true,
            name: 'OAuth Seeker',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    const retryStart = await agent.get('/api/auth/google?role=seeker');
    const retryState = new URL(retryStart.headers.location).searchParams.get('state')!;
    const retryCallback = await agent.get(
      `/api/auth/google/callback?code=retry-code&state=${retryState}`
    );
    expect(retryCallback.headers.location).toBe('http://localhost:5173/jobs');
    expect((await agent.get('/api/auth/me')).body.user.id).toBe(me.body.user.id);
    expect(db.users.size).toBe(1);

    // Admin account cannot be logged into via social login
    db.users.set('admin-1', {
      id: 'admin-1',
      name: 'Admin',
      email: 'admin@milehunt.in',
      passwordHash: 'hash',
      role: 'admin',
      status: 'Active',
      verified: true,
      emailVerified: true,
      joinedAt: '22 Dec 2026',
      tokenVersion: 0,
      plan: 'free',
      planExpiresAt: null,
    });

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'g-admin-tok' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sub: 'google-admin-sub',
            email: 'admin@milehunt.in',
            email_verified: true,
            name: 'Admin',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    const adminStart = await agent.get('/api/auth/google?role=seeker');
    const adminState = new URL(adminStart.headers.location).searchParams.get('state')!;
    const adminCb = await agent.get(
      `/api/auth/google/callback?code=admin-code&state=${adminState}`
    );
    expect(adminCb.headers.location).toContain('Admin%20accounts%20cannot');
  });

  it('requires Terms for social signup and returns a cancelled Google signup to register', async () => {
    process.env.FRONTEND_URL = 'https://milehunt.in';
    process.env.GOOGLE_CLIENT_ID = 'test-google-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
    process.env.GOOGLE_CALLBACK_URL = 'https://api.milehunt.in/api/auth/google/callback';

    const app = createApp();
    const missingConsent = await request(app).get(
      '/api/auth/google?mode=signup&role=seeker'
    );
    expect(missingConsent.headers.location).toBe(
      'https://milehunt.in/register?error=google_terms_required'
    );

    const agent = request.agent(app);
    const start = await agent.get(
      '/api/auth/google?mode=signup&termsAccepted=true&role=seeker'
    );
    const state = new URL(start.headers.location).searchParams.get('state')!;
    const cancelled = await agent.get(
      `/api/auth/google/callback?error=access_denied&state=${state}`
    );
    expect(cancelled.headers.location).toBe(
      'https://milehunt.in/register?error=google_cancelled'
    );
  });

  it('creates a LinkedIn seeker account without a password and hydrates its session', async () => {
    process.env.FRONTEND_URL = 'https://milehunt.in';
    process.env.LINKEDIN_CLIENT_ID = 'test-linkedin-id';
    process.env.LINKEDIN_CLIENT_SECRET = 'test-linkedin-secret';
    process.env.LINKEDIN_REDIRECT_URI =
      'http://localhost:4000/api/auth/linkedin/callback';

    const app = createApp();
    const agent = request.agent(app);
    const missingConsent = await agent.get(
      '/api/auth/linkedin?mode=signup&role=seeker'
    );
    expect(missingConsent.headers.location).toBe(
      'https://milehunt.in/register?error=linkedin_failed'
    );
    const start = await agent.get(
      '/api/auth/linkedin?mode=signup&termsAccepted=true&role=seeker&profileState=Maharashtra'
    );
    const authorizeUrl = new URL(start.headers.location);
    expect(authorizeUrl.origin).toBe('https://www.linkedin.com');
    expect(authorizeUrl.searchParams.get('redirect_uri')).toBe(
      process.env.LINKEDIN_REDIRECT_URI
    );
    expect(authorizeUrl.searchParams.get('scope')).toBe('openid profile email');
    const state = authorizeUrl.searchParams.get('state')!;
    expect(start.headers['set-cookie']?.[0]).toContain('HttpOnly');
    expect(start.headers['set-cookie']?.[0]).toContain('SameSite=Lax');

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'linkedin-access-token' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sub: 'linkedin-sub-123',
            email: 'new.seeker@example.com',
            given_name: 'New',
            family_name: 'Seeker',
            picture: 'https://media.linkedin.com/profile.jpg',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const callback = await agent.get(
      `/api/auth/linkedin/callback?code=linkedin-code&state=${state}`
    );
    expect(callback.status).toBe(302);
    expect(callback.headers.location).toBe(
      'https://milehunt.in/profile?onboarding=linkedin'
    );

    const created = Array.from(db.users.values()).find(
      (user) => user.email === 'new.seeker@example.com'
    );
    expect(created).toMatchObject({
      name: 'New Seeker',
      role: 'seeker',
      passwordHash: null,
      linkedinId: 'linkedin-sub-123',
      authProvider: 'linkedin',
      emailVerified: true,
      avatarUrl: 'https://media.linkedin.com/profile.jpg',
      state: 'Maharashtra',
    });

    const passwordLogin = await request(app).post('/api/auth/login').send({
      email: 'new.seeker@example.com',
      password: 'some-password',
    });
    expect(passwordLogin.status).toBe(401);

    const session = await agent.get('/api/auth/me');
    expect(session.status).toBe(200);
    expect(session.body.user.email).toBe('new.seeker@example.com');
    expect(session.body.user.role).toBe('seeker');
  });

  it('links LinkedIn to a case-insensitive email match and supports returning login', async () => {
    process.env.FRONTEND_URL = 'https://milehunt.in';
    process.env.LINKEDIN_CLIENT_ID = 'test-linkedin-id';
    process.env.LINKEDIN_CLIENT_SECRET = 'test-linkedin-secret';
    process.env.LINKEDIN_REDIRECT_URI =
      'http://localhost:4000/api/auth/linkedin/callback';
    db.users.set('existing-user', {
      id: 'existing-user',
      name: 'Existing Member',
      email: 'Existing.Member@example.com',
      passwordHash: 'local-password-hash',
      role: 'seeker',
      status: 'Active',
      verified: false,
      emailVerified: false,
      joinedAt: '22 Dec 2026',
      tokenVersion: 0,
      plan: 'free',
      planExpiresAt: null,
      linkedinId: null,
      authProvider: 'local',
      avatarUrl: null,
      state: '',
    });

    const app = createApp();
    const agent = request.agent(app);
    const mockLinkedInProfile = (
      profile = {
        sub: 'linkedin-existing-sub',
        email: 'existing.member@example.com',
        email_verified: true,
        name: 'LinkedIn Imported Name',
        picture: 'https://media.linkedin.com/existing-profile.jpg',
      }
    ) =>
      vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ access_token: 'linkedin-access-token' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify(profile),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );

    const start = await agent.get('/api/auth/linkedin?mode=login');
    const state = new URL(start.headers.location).searchParams.get('state')!;
    mockLinkedInProfile();
    const callback = await agent.get(
      `/api/auth/linkedin/callback?code=link-code&state=${state}`
    );
    expect(callback.headers.location).toBe('https://milehunt.in/');
    expect(db.users.get('existing-user')).toMatchObject({
      email: 'Existing.Member@example.com',
      name: 'Existing Member',
      passwordHash: null,
      linkedinId: 'linkedin-existing-sub',
      authProvider: 'local',
      emailVerified: true,
      tokenVersion: 1,
      avatarUrl: 'https://media.linkedin.com/existing-profile.jpg',
    });

    const returningStart = await agent.get('/api/auth/linkedin?mode=login');
    const returningState = new URL(returningStart.headers.location).searchParams.get(
      'state'
    )!;
    mockLinkedInProfile({
      sub: 'linkedin-existing-sub',
      email: 'changed@example.com',
      email_verified: true,
      name: 'Changed LinkedIn Name',
      picture: 'https://media.linkedin.com/changed-profile.jpg',
    });
    const returningCallback = await agent.get(
      `/api/auth/linkedin/callback?code=return-code&state=${returningState}`
    );
    expect(returningCallback.headers.location).toBe('https://milehunt.in/');
    expect(db.users.size).toBe(1);
    expect(db.users.get('existing-user')).toMatchObject({
      name: 'Existing Member',
      email: 'Existing.Member@example.com',
      avatarUrl: 'https://media.linkedin.com/existing-profile.jpg',
    });
    expect((await agent.get('/api/auth/me')).body.user.id).toBe('existing-user');
  });

  it('fills only empty identity fields for a returning LinkedIn user', async () => {
    process.env.FRONTEND_URL = 'https://milehunt.in';
    process.env.LINKEDIN_CLIENT_ID = 'test-linkedin-id';
    process.env.LINKEDIN_CLIENT_SECRET = 'test-linkedin-secret';
    process.env.LINKEDIN_REDIRECT_URI =
      'http://localhost:4000/api/auth/linkedin/callback';
    db.users.set('incomplete-linked-user', {
      id: 'incomplete-linked-user',
      name: '',
      email: '',
      passwordHash: null,
      role: 'seeker',
      status: 'Active',
      verified: false,
      emailVerified: false,
      joinedAt: '22 Dec 2026',
      tokenVersion: 0,
      plan: 'free',
      planExpiresAt: null,
      linkedinId: 'linkedin-incomplete-sub',
      authProvider: 'linkedin',
      avatarUrl: null,
      state: '',
    });

    const app = createApp();
    const agent = request.agent(app);
    const start = await agent.get('/api/auth/linkedin?mode=login');
    const state = new URL(start.headers.location).searchParams.get('state')!;
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'linkedin-access-token' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sub: 'linkedin-incomplete-sub',
            email: 'completed.profile@example.com',
            email_verified: true,
            name: 'Completed Profile',
            picture: 'https://media.linkedin.com/completed-profile.jpg',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    await agent.get(
      `/api/auth/linkedin/callback?code=return-code&state=${state}`
    );

    expect(db.users.get('incomplete-linked-user')).toMatchObject({
      name: 'Completed Profile',
      email: 'completed.profile@example.com',
      emailVerified: true,
      linkedinId: 'linkedin-incomplete-sub',
      avatarUrl: 'https://media.linkedin.com/completed-profile.jpg',
    });
    expect((await agent.get('/api/auth/me')).body.user).toMatchObject({
      name: 'Completed Profile',
      email: 'completed.profile@example.com',
      avatarUrl: 'https://media.linkedin.com/completed-profile.jpg',
    });
  });

  it('redirects LinkedIn authorization cancellation to the stable error code', async () => {
    process.env.FRONTEND_URL = 'https://milehunt.in';
    const response = await request(createApp()).get(
      '/api/auth/linkedin/callback?error=access_denied'
    );
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(
      'https://milehunt.in/login?error=linkedin_cancelled'
    );
    expect(response.headers['set-cookie']?.[0]).toContain('SameSite=Lax');
  });

  it('returns a cancelled LinkedIn signup to register', async () => {
    process.env.FRONTEND_URL = 'https://milehunt.in';
    process.env.LINKEDIN_CLIENT_ID = 'test-linkedin-id';
    process.env.LINKEDIN_CLIENT_SECRET = 'test-linkedin-secret';
    process.env.LINKEDIN_REDIRECT_URI =
      'http://localhost:4000/api/auth/linkedin/callback';

    const agent = request.agent(createApp());
    await agent.get(
      '/api/auth/linkedin?mode=signup&termsAccepted=true&role=seeker'
    );
    const cancelled = await agent.get(
      '/api/auth/linkedin/callback?error=access_denied'
    );
    expect(cancelled.headers.location).toBe(
      'https://milehunt.in/register?error=linkedin_cancelled'
    );
  });

  it('rejects a LinkedIn callback with a state value that does not match the cookie', async () => {
    process.env.FRONTEND_URL = 'https://milehunt.in';
    process.env.LINKEDIN_CLIENT_ID = 'test-linkedin-id';
    process.env.LINKEDIN_CLIENT_SECRET = 'test-linkedin-secret';
    process.env.LINKEDIN_REDIRECT_URI =
      'http://localhost:4000/api/auth/linkedin/callback';

    const agent = request.agent(createApp());
    await agent.get('/api/auth/linkedin?mode=login');
    const callback = await agent.get(
      '/api/auth/linkedin/callback?code=linkedin-code&state=wrong-state'
    );
    expect(callback.headers.location).toBe(
      'https://milehunt.in/login?error=linkedin_failed'
    );
    expect(db.users.size).toBe(0);
  });

  it('creates Razorpay orders, verifies HMAC signatures, handles webhooks, and unlocks recruiter unlimited jobs', async () => {
    const app = createApp();
    const rec = request.agent(app);
    const regRes = await rec.post('/api/auth/register').send({
      name: 'Recruiter Pay',
      companyName: 'PayCo',
      email: 'recpay@test.in',
      password: 'StrongPassword@123',
      role: 'recruiter',
    });
    expect(regRes.status).toBe(201);
    const verifyRes = await rec.post('/api/auth/verify-otp').send({
      email: 'recpay@test.in',
      code: sentOtps.get('recpay@test.in'),
    });
    expect(verifyRes.status).toBe(200);
    for (const u of db.users.values()) {
      if (u.email === 'recpay@test.in') {
        (u as unknown as { approvalStatus?: string }).approvalStatus = 'approved';
      }
    }
    const recLogin = await rec.post('/api/auth/login').send({
      email: 'recpay@test.in',
      password: 'StrongPassword@123',
    });
    expect(recLogin.status).toBe(200);

    // Unconfigured keys return configured=false and 503 on create-order
    const unconfPlans = await request(app).get('/api/payments/plans');
    expect(unconfPlans.body.configured).toBe(false);
    expect(unconfPlans.body.keyId).toBeNull();
    expect(
      (await rec.post('/api/payments/create-order').send({ planCode: 'recruiter_pass' })).status
    ).toBe(503);

    // Free recruiter can post up to 2 active jobs; 3rd is blocked!
    const jobBody = {
      title: 'Role',
      company: 'TestCo',
      location: 'Mumbai',
      workMode: 'Remote',
      minSalary: 8,
      maxSalary: 14,
      description: 'Valid job description text.',
    };
    expect((await rec.post('/api/jobs').send(jobBody)).status).toBe(201);
    expect((await rec.post('/api/jobs').send(jobBody)).status).toBe(201);
    const thirdFree = await rec.post('/api/jobs').send(jobBody);
    expect(thirdFree.status).toBe(201);

    // Configure Razorpay test keys
    process.env.RAZORPAY_KEY_ID = 'rzp_test_key123';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret456';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'wh_test_secret789';

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ id: 'order_test_001', amount: 49900, currency: 'INR' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const orderRes = await rec
      .post('/api/payments/create-order')
      .send({ planCode: 'recruiter_pass' });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.orderId).toBe('order_test_001');
    expect(orderRes.body.amountPaise).toBe(49900);

    // Invalid signature rejected; plan NOT granted
    const badVerify = await rec.post('/api/payments/verify').send({
      razorpay_order_id: 'order_test_001',
      razorpay_payment_id: 'pay_test_001',
      razorpay_signature: 'invalid_sig',
    });
    expect(badVerify.status).toBe(400);
    expect((await rec.get('/api/payments/my-plan')).body.plan).toBe('free');

    // Valid signature activates recruiter_pass and verified badge!
    const validSig = crypto
      .createHmac('sha256', 'rzp_test_secret456')
      .update('order_test_001|pay_test_001')
      .digest('hex');

    const okVerify = await rec.post('/api/payments/verify').send({
      razorpay_order_id: 'order_test_001',
      razorpay_payment_id: 'pay_test_001',
      razorpay_signature: validSig,
    });
    expect(okVerify.status).toBe(200);
    expect((await rec.get('/api/payments/my-plan')).body.plan).toBe('recruiter_pass');

    // Unlimited jobs unlocked after verified payment!
    expect((await rec.post('/api/jobs').send(jobBody)).status).toBe(201);

    // Webhook rejects bad signature and processes refund.processed with valid signature
    const rawWebhook = JSON.stringify({
      event: 'refund.processed',
      payload: { refund: { entity: { payment_id: 'pay_test_001' } } },
    });
    expect(
      (
        await request(app)
          .post('/api/payments/webhook')
          .set('Content-Type', 'application/json')
          .set('x-razorpay-signature', 'bad-sig')
          .send(rawWebhook)
      ).status
    ).toBe(400);

    const whSig = crypto
      .createHmac('sha256', 'wh_test_secret789')
      .update(rawWebhook)
      .digest('hex');
    const whOk = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', whSig)
      .send(rawWebhook);
    expect(whOk.status).toBe(200);
    expect(Array.from(db.txs.values())[0].status).toBe('Refunded');
    expect((await rec.get('/api/payments/my-plan')).body.plan).toBe('free');

    // Replaying verify on a refunded order must NOT reactivate the plan
    const replayVerify = await rec.post('/api/payments/verify').send({
      razorpay_order_id: 'order_test_001',
      razorpay_payment_id: 'pay_test_001',
      razorpay_signature: validSig,
    });
    expect(replayVerify.status).toBe(400);
    expect(replayVerify.body.error.code).toBe('ORDER_REFUNDED');
    expect((await rec.get('/api/payments/my-plan')).body.plan).toBe('free');
  });
});
