import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmailPayload } from '../lib/email.js';

const mockSendEmail = vi.fn(async (_payload: EmailPayload) => undefined);
const mockGetObjectFromR2 = vi.fn(async (_bucket: string, _key: string) => ({
  buffer: Buffer.from('%PDF-1.4 fake cv bytes'),
  contentType: 'application/pdf',
}));
const mockIsR2Configured = vi.fn(() => true);

let mockJob: {
  id: number;
  title: string;
  company: string;
  slug: string;
  hrEmail: string | null;
  hiringGroup: string;
  moderationStatus: string;
  recruiter: { status: string; email: string; role: string } | null;
};

let mockResume: {
  storedName: string;
  displayName: string;
  fileData: Uint8Array | null;
} | null;

vi.mock('../lib/email.js', () => ({
  sendEmail: (payload: EmailPayload) => mockSendEmail(payload),
}));

vi.mock('../lib/r2Storage.js', () => ({
  isR2Configured: () => mockIsR2Configured(),
  getPrivateBucket: () => 'milehunt-private',
  getObjectFromR2: (bucket: string, key: string) =>
    mockGetObjectFromR2(bucket, key),
}));

vi.mock('../lib/profileCompletion.js', () => ({
  MINIMUM_PROFILE_COMPLETION: 80,
  loadUserProfileCompletion: vi.fn(async () => 100),
}));

vi.mock('../middleware/auth.js', () => ({
  requireAuth: (
    req: express.Request,
    _res: express.Response,
    next: express.NextFunction
  ) => {
    req.user = {
      id: 'seek-1',
      name: 'Vinay Pradhan',
      email: 'vinay@example.com',
      role: 'seeker',
      verified: true,
      avatarUrl: null,
    };
    next();
  },
  requireRole:
    () =>
    (
      _req: express.Request,
      _res: express.Response,
      next: express.NextFunction
    ) =>
      next(),
}));

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    job: {
      findUnique: vi.fn(async () => mockJob),
    },
    application: {
      findUnique: vi.fn(async () => null),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'app-1',
        ...data,
      })),
    },
    user: {
      findUnique: vi.fn(async () => ({ plan: 'free', planExpiresAt: null })),
    },
    userResume: {
      findFirst: vi.fn(async () => mockResume),
    },
    userProfile: {
      findUnique: vi.fn(async () => null),
    },
  },
}));

import { createApplicationsRouter } from '../routes/applications.js';

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/applications', createApplicationsRouter());
  return app;
}

describe('HR application email and CV attachment', () => {
  beforeEach(() => {
    mockSendEmail.mockClear();
    mockGetObjectFromR2.mockClear();
    mockIsR2Configured.mockReturnValue(true);
    mockResume = {
      storedName: 'resumes/seek-1/cv-123.pdf',
      displayName: 'Vinay_Pradhan_CV.pdf',
      fileData: null,
    };
    mockJob = {
      id: 42,
      title: 'Arth',
      company: 'Acme Tech',
      slug: 'arth-acme',
      hrEmail: null,
      hiringGroup: 'trueHRS',
      moderationStatus: 'Live',
      recruiter: {
        status: 'Active',
        email: 'hr@acme.example.com',
        role: 'recruiter',
      },
    };
  });

  it('emails the posting recruiter with the candidate R2 CV attached when hrEmail is unset', async () => {
    const res = await request(makeApp()).post('/api/applications/42').send({});

    expect(res.status).toBe(201);
    expect(res.body.hrEmailStatus).toBe('sent');
    expect(mockGetObjectFromR2).toHaveBeenCalledWith(
      'milehunt-private',
      'resumes/seek-1/cv-123.pdf'
    );
    expect(mockSendEmail).toHaveBeenCalledOnce();
    const sent = mockSendEmail.mock.calls[0][0];
    expect(sent.to).toBe('hr@acme.example.com');
    expect(sent.text).toContain('Resume / CV: Attached');
    expect(sent.html).toContain('>Attached<');
    expect(sent.attachments).toEqual([
      {
        filename: 'Vinay_Pradhan_CV.pdf',
        content: Buffer.from('%PDF-1.4 fake cv bytes').toString('base64'),
        contentType: 'application/pdf',
      },
    ]);
  });

  it('prefers explicit job hrEmail over recruiter account email', async () => {
    mockJob.hrEmail = 'talent@curated.example.com';

    const res = await request(makeApp()).post('/api/applications/42').send({});

    expect(res.status).toBe(201);
    expect(res.body.hrEmailStatus).toBe('sent');
    expect(mockSendEmail.mock.calls[0][0].to).toBe('talent@curated.example.com');
  });

  it('does not email an admin account when a curated job has no hrEmail', async () => {
    mockJob.hrEmail = null;
    mockJob.recruiter = {
      status: 'Active',
      email: 'admin@milehunt.in',
      role: 'admin',
    };

    const res = await request(makeApp()).post('/api/applications/42').send({});

    expect(res.status).toBe(201);
    expect(res.body.hrEmailStatus).toBe('not_configured');
    expect(mockSendEmail).not.toHaveBeenCalled();
  });
});
