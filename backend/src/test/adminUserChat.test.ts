import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRole, UserStatus } from '@prisma/client';

interface MockUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  verified: boolean;
  emailVerified: boolean;
  approvalStatus: 'approved';
  companyName: string;
  companyWebsite: string;
  rejectionReason: string;
  requestedAt: Date | null;
  approvedAt: Date | null;
  tokenVersion: number;
  city: string;
  joinedAt: string;
  createdAt: Date;
  avatarUrl: string | null;
  permissions: string[];
  isActive: boolean;
}

const mockUsers = new Map<string, MockUser>();
const mockMessages: Array<{
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: Date | null;
  createdAt: Date;
}> = [];
const mockSendEmail = vi.fn(async (_payload: Record<string, unknown>) => undefined);

vi.mock('../lib/email.js', () => ({
  sendEmail: (payload: Record<string, unknown>) => mockSendEmail(payload),
}));

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: {
      findMany: vi.fn(async ({ where }: { where?: { role?: { not?: string } } }) =>
        [...mockUsers.values()]
          .filter((u) => !where?.role?.not || u.role !== where.role.not)
          .map((u) => ({
            ...u,
            profile:
              u.id === 'seeker-1'
                ? {
                    headline: 'Backend Developer',
                    bio: '',
                    location: 'Nagpur',
                    phone: '9876543210',
                    currentRole: 'Developer',
                    summary: 'Node.js engineer',
                    preferredLocations: ['Pune'],
                    preferredRole: 'SDE',
                    skills: ['TypeScript', 'Node.js', 'PostgreSQL'],
                    experience: [{ company: 'Acme' }],
                    education: [{ school: 'VNIT' }],
                    resumeName: 'riya.pdf',
                    resumeUrl: '',
                    githubUrl: 'https://github.com/riya',
                    linkedinUrl: '',
                    portfolioUrl: '',
                  }
                : u.id === 'recruiter-1'
                  ? {
                      headline: '',
                      bio: '',
                      location: 'Mumbai',
                      phone: '+91 98765 43210',
                      currentRole: 'HR Manager',
                      currentCompany: 'Acme Tech',
                      companyLegalName: 'Acme Technologies Pvt. Ltd.',
                      companyLogoUrl: '',
                      companyIndustry: 'IT',
                      companySize: '11–50 employees',
                      companyType: 'Private Limited',
                      companyAddress: '123 MG Road',
                      companyState: 'Maharashtra',
                      companyPinCode: '400001',
                      companyAbout: 'Building great products.',
                      summary: '',
                      preferredLocations: [],
                      preferredRole: '',
                      skills: [],
                      experience: [],
                      education: [],
                      resumeName: '',
                      resumeUrl: '',
                      githubUrl: '',
                      linkedinUrl: 'https://linkedin.com/company/acme-tech',
                      portfolioUrl: 'https://acme.example.com',
                    }
                : null,
            _count: { resumes: u.id === 'seeker-1' ? 1 : 0 },
          }))
      ),
      findUnique: vi.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        for (const u of mockUsers.values()) {
          if (where.id && u.id === where.id) return { ...u };
          if (where.email && u.email === where.email) return { ...u };
        }
        return null;
      }),
    },
    userProfile: {
      findUnique: vi.fn(async ({ where }: { where: { userId: string } }) =>
        where.userId === 'seeker-1'
          ? {
              headline: 'Backend Developer',
              bio: '',
              location: 'Nagpur',
              phone: '9876543210',
              currentRole: 'Developer',
              currentCompany: 'Acme',
              summary: 'Node.js engineer',
              preferredLocations: ['Pune'],
              preferredRole: 'SDE',
              preferredSalary: '',
              preferredShift: '',
              jobType: '',
              employmentType: '',
              totalExperience: '',
              currentSalary: '',
              noticePeriod: '',
              skills: ['TypeScript', 'Node.js', 'PostgreSQL'],
              openToWork: true,
              experience: [{ company: 'Acme' }],
              education: [{ school: 'VNIT' }],
              resumeName: 'riya.pdf',
              resumeSize: '140 KB',
              resumeUrl: 'stored-riya.pdf',
              githubUrl: 'https://github.com/riya',
              linkedinUrl: '',
              portfolioUrl: '',
            }
          : null
      ),
    },
    userResume: {
      count: vi.fn(async ({ where }: { where: { userId: string } }) =>
        where.userId === 'seeker-1' ? 1 : 0
      ),
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) =>
        where.userId === 'seeker-1'
          ? [
              {
                id: 'resume-1',
                displayName: 'Riya_CV.pdf',
                fileSize: '140 KB',
                createdAt: new Date('2026-12-27T10:00:00.000Z'),
              },
            ]
          : []
      ),
    },
    message: {
      findMany: vi.fn(async () =>
        mockMessages.map((m) => {
          const sender = mockUsers.get(m.senderId)!;
          return {
            ...m,
            sender: {
              id: sender.id,
              name: sender.name,
              role: sender.role,
              avatarUrl: sender.avatarUrl,
            },
          };
        })
      ),
      updateMany: vi.fn(async () => ({ count: 0 })),
      create: vi.fn(
        async ({
          data,
        }: {
          data: { senderId: string; recipientId: string; body: string };
        }) => {
          const created = {
            id: `msg-${mockMessages.length + 1}`,
            senderId: data.senderId,
            recipientId: data.recipientId,
            body: data.body,
            readAt: null,
            createdAt: new Date('2026-12-27T11:00:00.000Z'),
          };
          mockMessages.push(created);
          const sender = mockUsers.get(data.senderId)!;
          return {
            ...created,
            sender: {
              id: sender.id,
              name: sender.name,
              role: sender.role,
              avatarUrl: sender.avatarUrl,
            },
          };
        }
      ),
    },
  },
}));

import { createApp } from '../app.js';
import { signSessionToken } from '../lib/auth.js';

function makeToken(u: MockUser): string {
  return signSessionToken(
    {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      verified: u.verified,
      avatarUrl: u.avatarUrl,
      approvalStatus: u.approvalStatus,
      companyName: u.companyName,
      permissions: [],
      isActive: u.isActive,
    },
    u.tokenVersion
  );
}

describe('admin users profileCompletion and direct chat email', () => {
  const app = createApp();

  beforeEach(() => {
    mockUsers.clear();
    mockMessages.length = 0;
    mockSendEmail.mockReset();
    mockUsers.set('admin-1', {
      id: 'admin-1',
      name: 'MileHunt Admin',
      email: 'admin@milehunt.in',
      role: 'admin',
      status: 'Active',
      verified: true,
      emailVerified: true,
      approvalStatus: 'approved',
      companyName: '',
      companyWebsite: '',
      rejectionReason: '',
      requestedAt: null,
      approvedAt: null,
      tokenVersion: 0,
      city: 'Nagpur',
      joinedAt: '01 Dec 2026',
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
      avatarUrl: null,
      permissions: [],
      isActive: true,
    });
    mockUsers.set('seeker-1', {
      id: 'seeker-1',
      name: 'Riya Singh',
      email: 'riya@example.com',
      role: 'seeker',
      status: 'Active',
      verified: false,
      emailVerified: true,
      approvalStatus: 'approved',
      companyName: '',
      companyWebsite: '',
      rejectionReason: '',
      requestedAt: null,
      approvedAt: null,
      tokenVersion: 0,
      city: 'Nagpur',
      joinedAt: '27 Dec 2026',
      createdAt: new Date('2026-12-27T00:00:00.000Z'),
      avatarUrl: null,
      permissions: [],
      isActive: true,
    });
    mockUsers.set('recruiter-1', {
      id: 'recruiter-1',
      name: 'trueHRS',
      email: 'hr@acme.example.com',
      role: 'recruiter',
      status: 'Active',
      verified: false,
      emailVerified: true,
      approvalStatus: 'approved',
      companyName: 'Acme Tech',
      companyWebsite: 'https://acme.example.com',
      rejectionReason: '',
      requestedAt: null,
      approvedAt: null,
      tokenVersion: 0,
      city: 'Mumbai',
      joinedAt: '29 Dec 2026',
      createdAt: new Date('2026-12-29T00:00:00.000Z'),
      avatarUrl: null,
      permissions: [],
      isActive: true,
    });
  });

  it('returns computed profileCompletion percentages in GET /api/admin/users', async () => {
    const token = makeToken(mockUsers.get('admin-1')!);
    const res = await request(app)
      .get('/api/admin/users')
      .set('Cookie', `milehunt_token=${token}`);

    expect(res.status).toBe(200);
    const seeker = res.body.items.find((u: { id: string }) => u.id === 'seeker-1');
    const recruiter = res.body.items.find((u: { id: string }) => u.id === 'recruiter-1');
    const admin = res.body.items.find((u: { id: string }) => u.id === 'admin-1');
    expect(seeker.profileCompletion).toBe(100);
    expect(recruiter.profileCompletion).toBe(100);
    expect(admin.profileCompletion).toBe(9);
    expect(seeker.profile).toBeUndefined();
  });

  it('saves admin message and sends it to the user email', async () => {
    const token = makeToken(mockUsers.get('admin-1')!);
    const res = await request(app)
      .post('/api/admin/users/seeker-1/messages')
      .set('Cookie', `milehunt_token=${token}`)
      .send({ body: 'Hello Riya <script>alert(1)</script>' });

    expect(res.status).toBe(201);
    expect(res.body.emailSent).toBe(true);
    expect(mockMessages).toHaveLength(1);
    expect(mockSendEmail).toHaveBeenCalledTimes(1);
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'riya@example.com',
        template: 'admin_user_message',
        html: expect.stringContaining('&lt;script&gt;alert(1)&lt;/script&gt;'),
      })
    );

    const list = await request(app)
      .get('/api/admin/users/seeker-1/messages')
      .set('Cookie', `milehunt_token=${token}`);
    expect(list.status).toBe(200);
    expect(list.body.messages).toHaveLength(1);
  });

  it('returns user resumes with downloadUrl in GET /api/admin/users/:id/profile', async () => {
    const token = makeToken(mockUsers.get('admin-1')!);
    const res = await request(app)
      .get('/api/admin/users/seeker-1/profile')
      .set('Cookie', `milehunt_token=${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.resumes).toEqual([
      expect.objectContaining({
        id: 'resume-1',
        displayName: 'Riya_CV.pdf',
        fileSize: '140 KB',
        downloadUrl: '/api/profile/resumes/seeker-1/resume-1',
      }),
    ]);
  });

  it('prevents an admin from messaging themselves', async () => {
    const token = makeToken(mockUsers.get('admin-1')!);
    const res = await request(app)
      .post('/api/admin/users/admin-1/messages')
      .set('Cookie', `milehunt_token=${token}`)
      .send({ body: 'Hi self' });

    expect(res.status).toBe(400);
    expect(mockSendEmail).not.toHaveBeenCalled();
  });
});
