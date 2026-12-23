import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRole, UserStatus } from '@prisma/client';

interface MockUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  approvalStatus: 'approved';
  tokenVersion: number;
  phoneNumber: string | null;
  isPhoneVerified: boolean;
}

const mockUsers = new Map<string, MockUser>();
let lastSentSms: { phoneNumber: string; otp: string } | null = null;

vi.mock('../lib/fast2sms.js', () => ({
  sendFast2SmsOtp: vi.fn(async (phoneNumber: string, otp: string) => {
    lastSentSms = { phoneNumber, otp };
  }),
}));

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return mockUsers.get(where.id) ?? null;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<MockUser>;
        }) => {
          const u = mockUsers.get(where.id);
          if (!u) throw new Error('User not found');
          Object.assign(u, data);
          return u;
        }
      ),
    },
  },
}));

import { createApp } from '../app.js';
import { signSessionToken } from '../lib/auth.js';
import { getEnv } from '../lib/env.js';
import { clearPhoneOtpStore } from '../lib/phoneOtp.js';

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

describe('Mobile OTP Verification API (/api/verify/phone)', () => {
  beforeEach(() => {
    mockUsers.clear();
    clearPhoneOtpStore();
    lastSentSms = null;

    mockUsers.set('u-1', {
      id: 'u-1',
      name: 'Arth Jadav',
      email: 'arth@example.com',
      role: 'recruiter',
      status: 'Active',
      emailVerified: true,
      approvalStatus: 'approved',
      tokenVersion: 0,
      phoneNumber: null,
      isPhoneVerified: false,
    });
  });

  it('requires authentication on phone verification routes', async () => {
    const app = createApp();
    expect(
      (
        await request(app)
          .post('/api/verify/phone/send-otp')
          .send({ phone_number: '9876543210' })
      ).status
    ).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/verify/phone/verify-otp')
          .send({ phone_number: '9876543210', otp: '123456' })
      ).status
    ).toBe(401);
  });

  it('validates Indian 10-digit numbers, sends OTP, verifies once, updates user, and reflects in /api/auth/me', async () => {
    const app = createApp();
    const user = mockUsers.get('u-1')!;
    const cookie = authCookie(user);

    // Invalid number rejected
    const bad = await request(app)
      .post('/api/verify/phone/send-otp')
      .set('Cookie', cookie)
      .send({ phone_number: '12345' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_PHONE');

    // Valid number sends OTP via Fast2SMS mock
    const sent = await request(app)
      .post('/api/verify/phone/send-otp')
      .set('Cookie', cookie)
      .send({ phone_number: '+91 98765 43210' });
    expect(sent.status).toBe(200);
    expect(sent.body.phone_number).toBe('9876543210');
    expect(lastSentSms?.phoneNumber).toBe('9876543210');
    expect(lastSentSms?.otp).toMatch(/^\d{6}$/);

    // Immediate resend hits 60s cooldown
    const cooldown = await request(app)
      .post('/api/verify/phone/send-otp')
      .set('Cookie', cookie)
      .send({ phone_number: '9876543210' });
    expect(cooldown.status).toBe(429);

    // Wrong OTP rejected
    const wrong = await request(app)
      .post('/api/verify/phone/verify-otp')
      .set('Cookie', cookie)
      .send({
        phone_number: '9876543210',
        otp: lastSentSms!.otp === '000000' ? '111111' : '000000',
      });
    expect(wrong.status).toBe(400);

    // Correct OTP succeeds & marks user verified
    const ok = await request(app)
      .post('/api/verify/phone/verify-otp')
      .set('Cookie', cookie)
      .send({ phone_number: '9876543210', otp: lastSentSms!.otp });
    expect(ok.status).toBe(200);
    expect(ok.body.verified).toBe(true);
    expect(ok.body.phone_number).toBe('9876543210');
    expect(ok.body.is_phone_verified).toBe(true);

    // Reusing the same OTP fails
    const reuse = await request(app)
      .post('/api/verify/phone/verify-otp')
      .set('Cookie', cookie)
      .send({ phone_number: '9876543210', otp: lastSentSms!.otp });
    expect(reuse.status).toBe(400);

    // /api/auth/me returns persisted phone_number & is_phone_verified
    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(me.status).toBe(200);
    expect(me.body.user.phone_number).toBe('9876543210');
    expect(me.body.user.is_phone_verified).toBe(true);
  });
});
