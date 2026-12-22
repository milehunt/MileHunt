import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRole, UserStatus } from '@prisma/client';

const sentOtps = new Map<string, string>();

vi.mock('../lib/resend.js', () => ({
  sendOtpEmail: vi.fn(async ({ to, code }: { to: string; code: string }) => {
    sentOtps.set(to, code);
  }),
}));

interface MockUserRow {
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

interface MockOtpRow {
  id: string;
  userId: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  lockedAt: Date | null;
  usedAt: Date | null;
  createdAt: Date;
}

const mockUsers = new Map<string, MockUserRow>();
const mockOtps = new Map<string, MockOtpRow>();
let nextId = 1;
let nextOtpId = 1;

function pickFields<T extends Record<string, unknown>>(
  row: T,
  select?: Record<string, boolean>
) {
  if (!select) return { ...row };
  const out: Record<string, unknown> = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled) out[key] = row[key];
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
          let found: MockUserRow | undefined;
          if (where.id) {
            found = mockUsers.get(where.id);
          } else if (where.email) {
            for (const u of mockUsers.values()) {
              if (u.email === where.email) {
                found = u;
                break;
              }
            }
          }
          return found ? pickFields(found as unknown as Record<string, unknown>, select) : null;
        }
      ),
      create: vi.fn(
        async ({
          data,
          select,
        }: {
          data: Omit<MockUserRow, 'id' | 'emailVerified'> & { emailVerified?: boolean };
          select?: Record<string, boolean>;
        }) => {
          const row: MockUserRow = {
            id: `usr-${nextId++}`,
            emailVerified: false,
            ...data,
          };
          mockUsers.set(row.id, row);
          return pickFields(row as unknown as Record<string, unknown>, select);
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
          select,
        }: {
          where: { id: string };
          data: Partial<MockUserRow>;
          select?: Record<string, boolean>;
        }) => {
          const updated = { ...mockUsers.get(where.id)!, ...data };
          mockUsers.set(where.id, updated);
          return pickFields(updated as unknown as Record<string, unknown>, select);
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
          select?: Record<string, boolean>;
        }) => {
          const row = Array.from(mockOtps.values())
            .filter(
              (o) =>
                o.userId === where.userId &&
                (where.usedAt === undefined || o.usedAt === where.usedAt)
            )
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
          return row ? pickFields(row as unknown as Record<string, unknown>, select) : null;
        }
      ),
      count: vi.fn(async ({ where }: { where: { userId: string; createdAt?: { gte: Date } } }) =>
        Array.from(mockOtps.values()).filter(
          (o) => o.userId === where.userId && (!where.createdAt || o.createdAt >= where.createdAt.gte)
        ).length
      ),
      create: vi.fn(
        async ({
          data,
          select,
        }: {
          data: { userId: string; codeHash: string; expiresAt: Date };
          select?: Record<string, boolean>;
        }) => {
          const row: MockOtpRow = {
            id: `otp-${nextOtpId++}`,
            ...data,
            attempts: 0,
            lockedAt: null,
            usedAt: null,
            createdAt: new Date(),
          };
          mockOtps.set(row.id, row);
          return pickFields(row as unknown as Record<string, unknown>, select);
        }
      ),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockOtpRow> }) => {
        const updated = { ...mockOtps.get(where.id)!, ...data };
        mockOtps.set(where.id, updated);
        return updated;
      }),
      updateMany: vi.fn(
        async ({ where, data }: { where: { userId: string; usedAt: null }; data: Partial<MockOtpRow> }) => {
          let count = 0;
          for (const [id, o] of mockOtps.entries()) {
            if (o.userId === where.userId && o.usedAt === null) {
              mockOtps.set(id, { ...o, ...data });
              count += 1;
            }
          }
          return { count };
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = mockOtps.get(where.id);
        mockOtps.delete(where.id);
        return row;
      }),
    },
  },
}));

import { createApp } from '../app.js';
import { hashPassword } from '../lib/auth.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { createAuthRouter } from '../routes/auth.js';

function getSetCookies(res: request.Response): string[] {
  const header = res.headers['set-cookie'];
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

describe('Phase 2 - Authentication & Authorization', () => {
  beforeEach(() => {
    mockUsers.clear();
    mockOtps.clear();
    sentOtps.clear();
    nextId = 1;
    nextOtpId = 1;
    process.env.NODE_ENV = 'test';
  });

  async function verifyEmail(agentOrApp: request.Agent | ReturnType<typeof createApp> | express.Express, email: string) {
    const code = sentOtps.get(email.trim().toLowerCase());
    const client = typeof agentOrApp === 'function' ? request(agentOrApp) : agentOrApp;
    return client.post('/api/auth/verify-otp').send({ email, code });
  }

  describe('POST /api/auth/register', () => {
    it('registers a seeker unverified, hashes password, and sets httpOnly expiring Lax cookie after OTP verification', async () => {
      const app = createApp();
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Aarav Sharma',
        email: '  Aarav@Example.com ',
        password: 'StrongPassword@123',
        role: 'seeker',
      });

      expect(reg.status).toBe(201);
      expect(reg.body.requiresVerification).toBe(true);
      expect(reg.body.email).toBe('aarav@example.com');
      expect(getSetCookies(reg)).toHaveLength(0);

      const stored = mockUsers.get('usr-1')!;
      expect(stored.emailVerified).toBe(false);
      expect(stored.passwordHash).not.toBe('StrongPassword@123');
      expect(stored.passwordHash.startsWith('$2')).toBe(true);

      const res = await verifyEmail(app, 'aarav@example.com');
      expect(res.status).toBe(200);
      expect(res.body.user).toEqual({
        id: 'usr-1',
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'seeker',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.password).toBeUndefined();
      expect(mockUsers.get('usr-1')!.emailVerified).toBe(true);

      const cookies = getSetCookies(res);
      expect(cookies.length).toBeGreaterThan(0);
      const cookie = cookies[0];
      expect(cookie).toContain('milehunt_token=');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toMatch(/Max-Age=\d+/);
      expect(cookie).toContain('Expires=');
      expect(cookie).not.toContain('Secure');
    });

    it('registers a recruiter successfully and holds account pending admin approval after OTP', async () => {
      const app = createApp();
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Vikram Mehta',
        companyName: 'Company India',
        email: 'vikram@company.in',
        password: 'StrongPassword@123',
        role: 'recruiter',
      });
      expect(reg.status).toBe(201);

      const res = await verifyEmail(app, 'vikram@company.in');
      expect(res.status).toBe(200);
      expect(res.body.pendingApproval).toBe(true);
      expect(res.body.companyName).toBe('Company India');
    });

    it('sets Secure flag on session cookie in production', async () => {
      process.env.NODE_ENV = 'production';
      const app = createApp();
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Prod User',
        email: 'prod@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      });
      expect(reg.status).toBe(201);

      const res = await verifyEmail(app, 'prod@example.com');
      expect(res.status).toBe(200);
      expect(getSetCookies(res)[0]).toContain('Secure');
      expect(getSetCookies(res)[0]).toContain('SameSite=Lax');
    });

    it('uses SameSite=None; Secure automatically for cross-site *.onrender.com production origins', async () => {
      const prevOrigin = process.env.FRONTEND_ORIGIN;
      process.env.NODE_ENV = 'production';
      process.env.FRONTEND_ORIGIN = 'https://milehunt-jg26.onrender.com';
      try {
        const app = createApp();
        const reg = await request(app).post('/api/auth/register').send({
          name: 'Render User',
          email: 'render@example.com',
          password: 'StrongPassword@123',
          role: 'seeker',
        });
        expect(reg.status).toBe(201);

        const res = await verifyEmail(app, 'render@example.com');
        expect(res.status).toBe(200);
        expect(getSetCookies(res)[0]).toContain('Secure');
        expect(getSetCookies(res)[0]).toContain('SameSite=None');
      } finally {
        process.env.FRONTEND_ORIGIN = prevOrigin;
      }
    });

    it('rejects registration with role=admin', async () => {
      const app = createApp();
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky Admin',
        email: 'evil@example.com',
        password: 'StrongPassword@123',
        role: 'admin',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(mockUsers.size).toBe(0);
    });

    it('rejects duplicate email registration for verified accounts with 409', async () => {
      const app = createApp();
      const payload = {
        name: 'Priya Nair',
        email: 'priya@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      };
      const first = await request(app).post('/api/auth/register').send(payload);
      expect(first.status).toBe(201);
      expect((await verifyEmail(app, payload.email)).status).toBe(200);

      const second = await request(app).post('/api/auth/register').send(payload);
      expect(second.status).toBe(409);
      expect(second.body.error.code).toBe('EMAIL_TAKEN');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials and sets httpOnly cookie without returning hash', async () => {
      const app = createApp();
      await request(app).post('/api/auth/register').send({
        name: 'Ananya Sen',
        email: 'ananya@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      });
      await verifyEmail(app, 'ananya@example.com');

      const res = await request(app).post('/api/auth/login').send({
        email: 'ananya@example.com',
        password: 'StrongPassword@123',
      });

      expect(res.status).toBe(200);
      expect(res.body.user).toEqual({
        id: 'usr-1',
        name: 'Ananya Sen',
        email: 'ananya@example.com',
        role: 'seeker',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(getSetCookies(res)[0]).toContain('HttpOnly');
      expect(getSetCookies(res)[0]).toContain('SameSite=Lax');
    });

    it('returns the exact same error for wrong email and wrong password', async () => {
      const app = createApp();
      await request(app).post('/api/auth/register').send({
        name: 'Ananya Sen',
        email: 'ananya@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      });
      await verifyEmail(app, 'ananya@example.com');

      const wrongEmail = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'StrongPassword@123',
      });
      const wrongPassword = await request(app).post('/api/auth/login').send({
        email: 'ananya@example.com',
        password: 'WrongPassword@999',
      });

      expect(wrongEmail.status).toBe(401);
      expect(wrongPassword.status).toBe(401);
      expect(wrongEmail.body).toEqual(wrongPassword.body);
      expect(wrongEmail.body).toEqual({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      });
    });

    it('rejects suspended users with 403', async () => {
      const passwordHash = await hashPassword('StrongPassword@123');
      mockUsers.set('usr-sus', {
        id: 'usr-sus',
        name: 'Suspended User',
        email: 'suspended@example.com',
        passwordHash,
        role: 'seeker',
        status: 'Suspended',
        verified: false,
        emailVerified: true,
        joinedAt: '22 Dec 2026',
      });

      const app = createApp();
      const res = await request(app).post('/api/auth/login').send({
        email: 'suspended@example.com',
        password: 'StrongPassword@123',
      });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
    });
  });

  describe('GET /api/auth/me & POST /api/auth/logout', () => {
    it('returns current user with valid cookie, rejects missing/tampered/deleted, and clears on logout', async () => {
      const app = createApp();
      const agent = request.agent(app);

      const unauth = await agent.get('/api/auth/me');
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHORIZED');

      const reg = await agent.post('/api/auth/register').send({
        name: 'Kabir Mehta',
        email: 'kabir@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      });
      expect(reg.status).toBe(201);
      expect((await verifyEmail(agent, 'kabir@example.com')).status).toBe(200);

      const me = await agent.get('/api/auth/me');
      expect(me.status).toBe(200);
      expect(me.body.user).toEqual({
        id: 'usr-1',
        name: 'Kabir Mehta',
        email: 'kabir@example.com',
        role: 'seeker',
      });
      expect(me.body.user.passwordHash).toBeUndefined();

      // Tampered token
      const tampered = await request(app)
        .get('/api/auth/me')
        .set('Cookie', 'milehunt_token=not-a-valid-jwt');
      expect(tampered.status).toBe(401);

      // Expired token
      const expiredToken = jwt.sign(
        { sub: 'usr-1', role: 'seeker' },
        process.env.JWT_SECRET!,
        { expiresIn: -10 }
      );
      const expired = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `milehunt_token=${expiredToken}`);
      expect(expired.status).toBe(401);

      // Logout clears cookie
      const logoutRes = await agent.post('/api/auth/logout');
      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body).toEqual({ ok: true });
      expect(getSetCookies(logoutRes)[0]).toContain('milehunt_token=;');

      const afterLogout = await agent.get('/api/auth/me');
      expect(afterLogout.status).toBe(401);
    });

    it('rejects valid JWT if user no longer exists in database', async () => {
      const app = createApp();
      const agent = request.agent(app);

      await agent.post('/api/auth/register').send({
        name: 'Ghost User',
        email: 'ghost@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      });
      await verifyEmail(agent, 'ghost@example.com');

      mockUsers.clear();
      const me = await agent.get('/api/auth/me');
      expect(me.status).toBe(401);
      expect(me.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('requireAuth & requireRole middleware', () => {
    it('enforces role permissions accurately', async () => {
      const adminHash = await hashPassword('AdminPass@123');
      mockUsers.set('usr-admin', {
        id: 'usr-admin',
        name: 'Admin User',
        email: 'admin@milehunt.in',
        passwordHash: adminHash,
        role: 'admin',
        status: 'Active',
        verified: true,
        emailVerified: true,
        joinedAt: '22 Dec 2026',
      });

      const app = express();
      app.use(cookieParser());
      app.use(express.json());
      app.use('/api/auth', createAuthRouter());
      app.get(
        '/test/recruiter',
        requireAuth,
        requireRole('recruiter'),
        (_req, res) => {
          res.json({ ok: true, area: 'recruiter' });
        }
      );
      app.get('/test/admin', requireAuth, requireRole('admin'), (_req, res) => {
        res.json({ ok: true, area: 'admin' });
      });
      app.use(errorHandler);

      const seekerAgent = request.agent(app);
      await seekerAgent.post('/api/auth/register').send({
        name: 'Seeker',
        email: 'seeker@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      });
      await verifyEmail(seekerAgent, 'seeker@example.com');
      expect((await seekerAgent.get('/test/recruiter')).status).toBe(403);
      expect((await seekerAgent.get('/test/admin')).status).toBe(403);

      const recruiterAgent = request.agent(app);
      await recruiterAgent.post('/api/auth/register').send({
        name: 'Recruiter',
        companyName: 'Example Corp',
        email: 'recruiter@example.com',
        password: 'StrongPassword@123',
        role: 'recruiter',
      });
      await verifyEmail(recruiterAgent, 'recruiter@example.com');
      for (const u of mockUsers.values()) {
        if (u.email === 'recruiter@example.com') {
          (u as unknown as { approvalStatus?: string }).approvalStatus = 'approved';
        }
      }
      await recruiterAgent.post('/api/auth/login').send({
        email: 'recruiter@example.com',
        password: 'StrongPassword@123',
      });
      expect((await recruiterAgent.get('/test/recruiter')).status).toBe(200);
      expect((await recruiterAgent.get('/test/admin')).status).toBe(403);

      const adminAgent = request.agent(app);
      const adminLogin = await adminAgent.post('/api/auth/login').send({
        email: 'admin@milehunt.in',
        password: 'AdminPass@123',
      });
      expect(adminLogin.status).toBe(200);
      expect((await adminAgent.get('/test/admin')).status).toBe(200);
      expect((await adminAgent.get('/test/recruiter')).status).toBe(403);

      // Unauthenticated
      expect((await request(app).get('/test/admin')).status).toBe(401);
    });
  });

  describe('Rate Limiting', () => {
    it('rate limits login and register independently with consistent 429 JSON', async () => {
      const app = createApp({ authRateLimit: { windowMs: 60_000, max: 2 } });

      // Exhaust login limiter (2 allowed, 3rd blocked)
      await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'wrong',
      });
      await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'wrong',
      });
      const loginBlocked = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'wrong',
      });
      expect(loginBlocked.status).toBe(429);
      expect(loginBlocked.body).toEqual({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message:
            'Too many authentication attempts. Please try again later.',
        },
      });

      // Register limiter still has its own budget
      const reg1 = await request(app).post('/api/auth/register').send({
        name: 'User One',
        email: 'one@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      });
      const reg2 = await request(app).post('/api/auth/register').send({
        name: 'User Two',
        email: 'two@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      });
      expect(reg1.status).toBe(201);
      expect(reg2.status).toBe(201);

      const regBlocked = await request(app).post('/api/auth/register').send({
        name: 'User Three',
        email: 'three@example.com',
        password: 'StrongPassword@123',
        role: 'seeker',
      });
      expect(regBlocked.status).toBe(429);
      expect(regBlocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    });
  });

  describe('CORS Policy', () => {
    it('allows only configured FRONTEND_ORIGIN with credentials and blocks others', async () => {
      const app = createApp();

      const allowed = await request(app)
        .get('/api/health')
        .set('Origin', 'http://localhost:5173');
      expect(allowed.status).toBe(200);
      expect(allowed.headers['access-control-allow-origin']).toBe(
        'http://localhost:5173'
      );
      expect(allowed.headers['access-control-allow-credentials']).toBe('true');

      const blocked = await request(app)
        .get('/api/health')
        .set('Origin', 'https://evil.example.com');
      expect(blocked.status).toBe(403);
      expect(blocked.body.error.code).toBe('CORS_FORBIDDEN');
      expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('Malformed JSON handling', () => {
    it('returns consistent 400 JSON error for invalid JSON bodies', async () => {
      const app = createApp();
      const res = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{bad json');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_JSON');
    });
  });
});
