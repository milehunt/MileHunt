import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRole, UserStatus } from '@prisma/client';

interface MockUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  verified: boolean;
  emailVerified: boolean;
  tokenVersion: number;
  city: string;
  lastSeenAt: Date | null;
  createdAt: Date;
  profile: { headline: string; photoUrl: string } | null;
}

interface MockMessage {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: Date | null;
  createdAt: Date;
}

const mockUsers = new Map<string, MockUser>();
let mockMessages: MockMessage[] = [];
let msgCounter = 1;

function matchesWhereUser(u: MockUser, where: Record<string, unknown> = {}): boolean {
  if (where.id && typeof where.id === 'object' && 'in' in where.id) {
    if (!((where.id as { in: string[] }).in.includes(u.id))) return false;
  } else if (typeof where.id === 'string' && u.id !== where.id) {
    return false;
  }
  if (where.role && typeof where.role === 'object' && 'in' in where.role) {
    if (!((where.role as { in: string[] }).in.includes(u.role))) return false;
  }
  if (typeof where.status === 'string' && u.status !== where.status) {
    return false;
  }
  if (
    typeof where.emailVerified === 'boolean' &&
    u.emailVerified !== where.emailVerified
  ) {
    return false;
  }
  return true;
}

function projectUser(u: MockUser, select?: Record<string, unknown>) {
  if (!select) return u;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(select)) {
    if (select[key]) {
      out[key] = u[key as keyof MockUser];
    }
  }
  return out;
}

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where, select }: { where: { id: string }; select?: Record<string, unknown> }) => {
        const u = mockUsers.get(where.id);
        return u ? projectUser(u, select) : null;
      }),
      findMany: vi.fn(async ({ where, select }: { where?: Record<string, unknown>; select?: Record<string, unknown> }) => {
        return Array.from(mockUsers.values())
          .filter((u) => matchesWhereUser(u, where))
          .map((u) => projectUser(u, select));
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockUser> }) => {
        const u = mockUsers.get(where.id);
        if (!u) throw new Error('User not found');
        Object.assign(u, data);
        return { id: u.id };
      }),
    },
    message: {
      findMany: vi.fn(async ({ where, orderBy, take }: {
        where: { OR?: Array<{ senderId?: string; recipientId?: string }> };
        orderBy?: { createdAt?: 'asc' | 'desc' };
        take?: number;
      }) => {
        let rows = mockMessages.filter((m) => {
          if (!where.OR) return true;
          return where.OR.some((clause) => {
            if (clause.senderId && m.senderId !== clause.senderId) return false;
            if (clause.recipientId && m.recipientId !== clause.recipientId) return false;
            return true;
          });
        });
        if (orderBy?.createdAt === 'desc') {
          rows = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        } else {
          rows = rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        }
        return take ? rows.slice(0, take) : rows;
      }),
      create: vi.fn(async ({ data }: { data: { senderId: string; recipientId: string; body: string } }) => {
        const msg: MockMessage = {
          id: `msg-${msgCounter++}`,
          senderId: data.senderId,
          recipientId: data.recipientId,
          body: data.body,
          readAt: null,
          createdAt: new Date(Date.now() + msgCounter),
        };
        mockMessages.push(msg);
        return msg;
      }),
      updateMany: vi.fn(async ({ where, data }: {
        where: { senderId?: string; recipientId?: string; readAt?: null };
        data: { readAt: Date };
      }) => {
        let count = 0;
        for (const m of mockMessages) {
          if (where.senderId && m.senderId !== where.senderId) continue;
          if (where.recipientId && m.recipientId !== where.recipientId) continue;
          if (where.readAt === null && m.readAt !== null) continue;
          m.readAt = data.readAt;
          count += 1;
        }
        return { count };
      }),
    },
  },
}));

import { createApp } from '../app.js';
import { signSessionToken } from '../lib/auth.js';
import { getEnv } from '../lib/env.js';

function authCookie(user: MockUser): string {
  const token = signSessionToken(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    user.tokenVersion
  );
  return `${getEnv().COOKIE_NAME}=${token}`;
}

describe('Direct Chat API (/api/chat)', () => {
  beforeEach(() => {
    mockUsers.clear();
    mockMessages = [];
    msgCounter = 1;

    mockUsers.set('u-seeker', {
      id: 'u-seeker',
      name: 'Arth Jadav',
      email: 'arth@example.com',
      passwordHash: 'secret-hash-1',
      role: 'seeker',
      status: 'Active',
      verified: true,
      emailVerified: true,
      tokenVersion: 0,
      city: 'Mumbai',
      lastSeenAt: new Date(),
      createdAt: new Date('2026-12-20T10:00:00Z'),
      profile: { headline: 'Full Stack Dev', photoUrl: '' },
    });
    mockUsers.set('u-recruiter', {
      id: 'u-recruiter',
      name: 'Vikram Mehta',
      email: 'vikram@example.com',
      passwordHash: 'secret-hash-2',
      role: 'recruiter',
      status: 'Active',
      verified: true,
      emailVerified: true,
      tokenVersion: 0,
      city: 'Bengaluru',
      lastSeenAt: new Date(Date.now() - 60 * 60 * 1000),
      createdAt: new Date('2026-12-19T10:00:00Z'),
      profile: { headline: 'Hiring Manager', photoUrl: '' },
    });
    mockUsers.set('u-admin', {
      id: 'u-admin',
      name: 'MileHunt Admin',
      email: 'admin@milehunt.in',
      passwordHash: 'secret-hash-3',
      role: 'admin',
      status: 'Active',
      verified: true,
      emailVerified: true,
      tokenVersion: 0,
      city: 'Mumbai',
      lastSeenAt: new Date(),
      createdAt: new Date('2026-12-18T10:00:00Z'),
      profile: null,
    });
    mockUsers.set('u-suspended', {
      id: 'u-suspended',
      name: 'Suspended User',
      email: 'bad@example.com',
      passwordHash: 'secret-hash-4',
      role: 'seeker',
      status: 'Suspended',
      verified: false,
      emailVerified: true,
      tokenVersion: 0,
      city: 'Delhi',
      lastSeenAt: null,
      createdAt: new Date('2026-12-17T10:00:00Z'),
      profile: null,
    });
  });

  it('requires authentication on all chat routes', async () => {
    const app = createApp();
    expect((await request(app).get('/api/chat/people')).status).toBe(401);
    expect(
      (await request(app).get('/api/chat/conversations/u-recruiter')).status
    ).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/chat/conversations/u-recruiter/messages')
          .send({ body: 'Hi' })
      ).status
    ).toBe(401);
  });

  it('returns live people count matching active verified seekers/recruiters without PII', async () => {
    const app = createApp();
    const seeker = mockUsers.get('u-seeker')!;
    const res = await request(app)
      .get('/api/chat/people')
      .set('Cookie', authCookie(seeker));

    expect(res.status).toBe(200);
    expect(res.body.liveCount).toBe(2);
    expect(res.body.people).toHaveLength(2);
    expect(res.body.totalUnread).toBe(0);

    const recruiterRow = res.body.people.find(
      (p: { id: string }) => p.id === 'u-recruiter'
    );
    const selfRow = res.body.people.find(
      (p: { id: string }) => p.id === 'u-seeker'
    );
    expect(recruiterRow.isSelf).toBe(false);
    expect(recruiterRow.isOnline).toBe(false);
    expect(selfRow.isSelf).toBe(true);
    expect(selfRow.isOnline).toBe(true);

    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('arth@example.com');
    expect(serialized).not.toContain('vikram@example.com');
    expect(serialized).not.toContain('u-suspended');
  });

  it('sends messages, isolates conversations, marks incoming read, and ignores spoofed senderId', async () => {
    const app = createApp();
    const seeker = mockUsers.get('u-seeker')!;
    const recruiter = mockUsers.get('u-recruiter')!;
    const admin = mockUsers.get('u-admin')!;

    const sendRes = await request(app)
      .post('/api/chat/conversations/u-recruiter/messages')
      .set('Cookie', authCookie(seeker))
      .send({ body: '  Hello Vikram!  ', senderId: 'u-admin' });

    expect(sendRes.status).toBe(201);
    expect(sendRes.body.message.senderId).toBe('u-seeker');
    expect(sendRes.body.message.body).toBe('Hello Vikram!');

    // Unread count should be 1 for recruiter
    const peopleRecruiter = await request(app)
      .get('/api/chat/people')
      .set('Cookie', authCookie(recruiter));
    expect(peopleRecruiter.body.totalUnread).toBe(1);

    // Recruiter opens thread -> marks incoming read
    const convRes = await request(app)
      .get('/api/chat/conversations/u-seeker')
      .set('Cookie', authCookie(recruiter));
    expect(convRes.status).toBe(200);
    expect(convRes.body.messages).toHaveLength(1);
    expect(convRes.body.messages[0].body).toBe('Hello Vikram!');

    const peopleAfterRead = await request(app)
      .get('/api/chat/people')
      .set('Cookie', authCookie(recruiter));
    expect(peopleAfterRead.body.totalUnread).toBe(0);

    // Admin has no messages with seeker -> thread stays isolated
    const adminConv = await request(app)
      .get('/api/chat/conversations/u-seeker')
      .set('Cookie', authCookie(admin));
    expect(adminConv.status).toBe(200);
    expect(adminConv.body.messages).toHaveLength(0);
  });

  it('includes active admin partner who messaged caller without inflating liveCount', async () => {
    const app = createApp();
    const seeker = mockUsers.get('u-seeker')!;
    const admin = mockUsers.get('u-admin')!;

    await request(app)
      .post('/api/chat/conversations/u-seeker/messages')
      .set('Cookie', authCookie(admin))
      .send({ body: 'Welcome to MileHunt!' });

    const peopleRes = await request(app)
      .get('/api/chat/people')
      .set('Cookie', authCookie(seeker));

    expect(peopleRes.body.liveCount).toBe(2);
    expect(peopleRes.body.people).toHaveLength(3);
    expect(peopleRes.body.totalUnread).toBe(1);
  });

  it('rejects self-messaging, empty messages, overly long messages, and unavailable recipients', async () => {
    const app = createApp();
    const seeker = mockUsers.get('u-seeker')!;

    expect(
      (
        await request(app)
          .post('/api/chat/conversations/u-seeker/messages')
          .set('Cookie', authCookie(seeker))
          .send({ body: 'hi me' })
      ).status
    ).toBe(400);

    expect(
      (
        await request(app)
          .post('/api/chat/conversations/u-recruiter/messages')
          .set('Cookie', authCookie(seeker))
          .send({ body: '   ' })
      ).status
    ).toBe(400);

    expect(
      (
        await request(app)
          .post('/api/chat/conversations/u-recruiter/messages')
          .set('Cookie', authCookie(seeker))
          .send({ body: 'a'.repeat(1001) })
      ).status
    ).toBe(400);

    expect(
      (
        await request(app)
          .post('/api/chat/conversations/missing-user/messages')
          .set('Cookie', authCookie(seeker))
          .send({ body: 'hello' })
      ).status
    ).toBe(404);

    expect(
      (
        await request(app)
          .post('/api/chat/conversations/u-suspended/messages')
          .set('Cookie', authCookie(seeker))
          .send({ body: 'hello' })
      ).status
    ).toBe(403);
  });

  it('automatically strips mobile numbers and emails, blocks contact-only messages, and preserves salaries/dates', async () => {
    const app = createApp();
    const seeker = mockUsers.get('u-seeker')!;

    // Mixed text -> strips phone & email automatically
    const mixedRes = await request(app)
      .post('/api/chat/conversations/u-recruiter/messages')
      .set('Cookie', authCookie(seeker))
      .send({
        body: 'Hi call +91 98765 43210 or mail test.user@gmail.com today!',
      });
    expect(mixedRes.status).toBe(201);
    expect(mixedRes.body.redacted).toBe(true);
    expect(mixedRes.body.removedPhone).toBe(true);
    expect(mixedRes.body.removedEmail).toBe(true);
    expect(mixedRes.body.message.body).toBe('Hi call or mail today!');

    // Obfuscated email & concatenation bypass
    const obfRes = await request(app)
      .post('/api/chat/conversations/u-recruiter/messages')
      .set('Cookie', authCookie(seeker))
      .send({ body: 'Ping me john at gmail dot com or 98765 a@b.com 43210 please' });
    expect(obfRes.status).toBe(201);
    expect(obfRes.body.redacted).toBe(true);
    expect(obfRes.body.message.body).toBe('Ping me or please');

    // Contact-only messages -> rejected with 400
    const phoneOnly = await request(app)
      .post('/api/chat/conversations/u-recruiter/messages')
      .set('Cookie', authCookie(seeker))
      .send({ body: '9876543210' });
    expect(phoneOnly.status).toBe(400);
    expect(phoneOnly.body.error.code).toBe('CONTACT_INFO_BLOCKED');

    const emailOnly = await request(app)
      .post('/api/chat/conversations/u-recruiter/messages')
      .set('Cookie', authCookie(seeker))
      .send({ body: 'arth@example.com' });
    expect(emailOnly.status).toBe(400);
    expect(emailOnly.body.error.code).toBe('CONTACT_INFO_BLOCKED');

    // Normal numbers (salary, PIN, date) stay untouched
    const safeRes = await request(app)
      .post('/api/chat/conversations/u-recruiter/messages')
      .set('Cookie', authCookie(seeker))
      .send({ body: 'Budget is ₹12,00,000, PIN 400001, joining 2026-12-22.' });
    expect(safeRes.status).toBe(201);
    expect(safeRes.body.redacted).toBe(false);
    expect(safeRes.body.message.body).toBe(
      'Budget is ₹12,00,000, PIN 400001, joining 2026-12-22.'
    );
  });

  it('strips numerical words, social platforms, abusive terms, and meetup phrases while keeping safe words', async () => {
    const app = createApp();
    const seeker = mockUsers.get('u-seeker')!;

    const mixedRes = await request(app)
      .post('/api/chat/conversations/u-recruiter/messages')
      .set('Cookie', authCookie(seeker))
      .send({
        body: 'Someone called nine eight on gmail whatapp whatsapp facebook instagram linkedin for money love sex fuck rape to meet you soon',
      });
    expect(mixedRes.status).toBe(201);
    expect(mixedRes.body.redacted).toBe(true);
    expect(mixedRes.body.removedNumberWord).toBe(true);
    expect(mixedRes.body.removedRestrictedWord).toBe(true);
    expect(mixedRes.body.message.body).toBe('Someone called on for to soon');

    // Only restricted content -> rejected with 400 CONTENT_RESTRICTED
    const blockedRes = await request(app)
      .post('/api/chat/conversations/u-recruiter/messages')
      .set('Cookie', authCookie(seeker))
      .send({ body: 'one two whatsapp meet u f*ck' });
    expect(blockedRes.status).toBe(400);
    expect(blockedRes.body.error.code).toBe('CONTENT_RESTRICTED');

    // Safe words containing substrings remain intact
    const safeWords = await request(app)
      .post('/api/chat/conversations/u-recruiter/messages')
      .set('Cookie', authCookie(seeker))
      .send({
        body: 'Someone with phone skills is done with the instant project content',
      });
    expect(safeWords.status).toBe(201);
    expect(safeWords.body.redacted).toBe(false);
  });
});
