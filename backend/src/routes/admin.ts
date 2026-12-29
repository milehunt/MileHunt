import crypto from 'node:crypto';
import type { Prisma, UserRole } from '@prisma/client';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { sendEmail } from '../lib/email.js';
import {
  buildRecruiterApprovedEmail,
  buildRecruiterRejectedEmail,
} from '../lib/emailTemplates.js';
import { getEnv } from '../lib/env.js';
import { hashPassword } from '../lib/auth.js';
import {
  deleteUploadedFile,
  detectImageType,
  PHOTOS_DIR,
  RESUMES_DIR,
} from '../lib/fileValidation.js';
import {
  deleteAvatarFromR2ByUrl,
  deleteObjectsFromR2,
  getPrivateBucket,
  isR2Configured,
  uploadCompanyLogoToR2,
} from '../lib/r2Storage.js';
import { parseIndiaLocation } from '../lib/indiaLocation.js';
import { prisma } from '../lib/prisma.js';
import {
  getProfileCompletionPercent,
  loadUserProfileCompletion,
} from '../lib/profileCompletion.js';
import {
  formatSalaryRange,
  makeMonogram,
  serializeJob,
  slugifyJobTitle,
  workModeFromApi,
} from '../lib/serializers.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  ADMIN_PERMISSION_KEYS,
  normalizeAdminPermissions,
  requireAdminPermission,
} from '../middleware/adminRbac.js';
import { AppError } from '../middleware/errorHandler.js';

const jobIdParamSchema = z.object({
  id: z.coerce
    .number()
    .int()
    .positive('Job ID must be a positive integer')
    .max(2_147_483_647, 'Invalid job ID'),
});

const stringIdParamSchema = z.object({
  id: z.string().trim().min(1, 'ID is required').max(120),
});

const moderateJobSchema = z.object({
  status: z.enum(['Pending', 'Live', 'Paused', 'Rejected']),
});

const featureJobSchema = z.object({
  featured: z.boolean().optional(),
});

const adminSkillsSchema = z
  .union([
    z.array(z.string().trim().min(1).max(80)).max(30),
    z.string().trim().max(1000),
  ])
  .transform((val) => {
    const raw = Array.isArray(val) ? val : val.split(',');
    return raw
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 30);
  });

const adminCreateJobSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    company: z.string().trim().min(2, 'Company is required').max(120),
    companyLogoUrl: z.string().trim().max(1000).default(''),
    location: z.string().trim().min(2, 'Location is required').max(120),
    workMode: z.enum(['Remote', 'Hybrid', 'On-site']).default('Hybrid'),
    salaryNegotiable: z.boolean().default(false),
    minSalary: z.coerce.number().positive().max(500).default(6),
    maxSalary: z.coerce.number().positive().max(500).default(12),
    experience: z.string().trim().min(1).max(40).default('0–3 yrs'),
    category: z.string().trim().max(80).optional(),
    skills: adminSkillsSchema.default([]),
    hiringGroup: z.string().trim().min(2).max(100).default('Milehunt'),
    description: z.string().trim().min(10, 'Description must be at least 10 characters').max(10000),
    hr_email: z
      .string()
      .trim()
      .toLowerCase()
      .optional()
      .default('')
      .refine((v) => !v || z.string().email().safeParse(v).success, {
        message: 'Please enter a valid official HR email address',
      }),
    slug: z.string().trim().max(100).optional().default(''),
  })
  .refine((d) => d.maxSalary >= d.minSalary, {
    message: 'Max salary must be greater than or equal to min salary',
    path: ['maxSalary'],
  });

const verifyUserSchema = z.object({
  verified: z.boolean().optional(),
});

const suspendUserSchema = z.object({
  status: z.enum(['Active', 'Suspended']).optional(),
});

const reportReplySchema = z.object({
  message: z.string().trim().min(1, 'Reply cannot be empty').max(4000),
});

const optionalProfileHttpUrl = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Link must be a valid http(s) URL' }
  );

const adminUserProfileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  headline: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(40).optional(),
  currentRole: z.string().trim().max(120).optional(),
  currentCompany: z.string().trim().max(120).optional(),
  companyName: z.string().trim().max(140).optional(),
  companyWebsite: optionalProfileHttpUrl.optional(),
  companyLegalName: z.string().trim().max(160).optional(),
  companyLogoUrl: z.string().trim().max(1000).optional(),
  companyIndustry: z.string().trim().max(100).optional(),
  companySize: z.string().trim().max(60).optional(),
  companyType: z.string().trim().max(80).optional(),
  companyAddress: z.string().trim().max(300).optional(),
  companyState: z.string().trim().max(80).optional(),
  companyPinCode: z.string().trim().max(12).optional(),
  companyAbout: z.string().trim().max(1000).optional(),
  linkedinUrl: optionalProfileHttpUrl.optional(),
  summary: z.string().trim().max(3000).optional(),
  preferredLocations: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  preferredRole: z.string().trim().max(120).optional(),
  preferredSalary: z.string().trim().max(80).optional(),
  preferredShift: z.string().trim().max(80).optional(),
  jobType: z.string().trim().max(80).optional(),
  employmentType: z.string().trim().max(80).optional(),
  totalExperience: z.string().trim().max(80).optional(),
  currentSalary: z.string().trim().max(80).optional(),
  noticePeriod: z.string().trim().max(80).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(50).optional(),
  openToWork: z.boolean().optional(),
});

const rejectRecruiterSchema = z.object({
  reason: z.string().trim().max(500).optional().default(''),
});

const listUsersQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  role: z.enum(['seeker', 'recruiter', 'admin']).optional(),
  status: z.enum(['Active', 'Suspended']).optional(),
});

const createEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
  permissions: z
    .array(z.enum(ADMIN_PERMISSION_KEYS))
    .max(ADMIN_PERMISSION_KEYS.length)
    .default([])
    .transform((permissions) => [...new Set(permissions)]),
  isActive: z.boolean().default(true),
});

const updateEmployeeSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    password: z.string().min(8).max(128).optional(),
    permissions: z
      .array(z.enum(ADMIN_PERMISSION_KEYS))
      .max(ADMIN_PERMISSION_KEYS.length)
      .transform((permissions) => [...new Set(permissions)])
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one field must be provided',
  });

const socialUsersQuerySchema = z.object({
  provider: z.enum(['all', 'google', 'linkedin']).default('all'),
  search: z.string().trim().max(120).default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const socialProviderIdSchema = z.preprocess(
  (value) => (typeof value === 'string' && !value.trim() ? null : value),
  z.string().trim().min(1).max(255).nullable().optional()
);

const socialUserUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).optional(),
    role: z.enum(['seeker', 'recruiter', 'admin']).optional(),
    isVerified: z.boolean().optional(),
    googleId: socialProviderIdSchema,
    linkedinId: socialProviderIdSchema,
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one field must be provided',
  });

const adminChatMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message must be 2000 characters or less'),
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const reportStatusSchema = z.object({
  status: z.enum(['Open', 'Reviewing', 'Resolved', 'Dismissed']),
});

const safeLinkUrlSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => {
      if (!val) return true;
      if (/[\s\u0000-\u001f\\]/.test(val)) return false;
      if (val.startsWith('/') && !val.startsWith('//')) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must be a relative path or http(s) URL' }
  );

const adImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const createAdSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(120),
  subtitle: z.string().trim().max(240).default(''),
  imageUrl: safeLinkUrlSchema.default(''),
  linkUrl: safeLinkUrlSchema.default('/jobs'),
  active: z.boolean().default(true),
});

const updateAdSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  subtitle: z.string().trim().max(240).optional(),
  imageUrl: safeLinkUrlSchema.optional(),
  linkUrl: safeLinkUrlSchema.optional(),
  active: z.boolean().optional(),
});

const updateSettingsSchema = z.object({
  autoApproveJobs: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  announcementBanner: z.string().trim().max(300).optional(),
});

async function logAdminAction(
  admin: { id: string; email: string },
  action: string,
  targetType: string,
  targetId: string,
  details = ''
) {
  await prisma.adminAuditLog.create({
    data: {
      adminId: admin.id,
      adminEmail: admin.email,
      action,
      targetType,
      targetId,
      details,
    },
  });
}

function isSocialUser(user: {
  authProvider: string;
  googleId: string | null;
  linkedinId: string | null;
}): boolean {
  return (
    user.authProvider === 'google' ||
    user.authProvider === 'linkedin' ||
    user.googleId !== null ||
    user.linkedinId !== null
  );
}
function isPrismaUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    err.code === 'P2002'
  );
}

async function hardDeleteUserAccount(userId: string): Promise<number> {
  try {
    const [deletedJobs] = await prisma.$transaction([
      prisma.job.deleteMany({ where: { recruiterId: userId } }),
      prisma.interviewEvent.deleteMany({ where: { senderId: userId } }),
      prisma.report.updateMany({
        where: { reporterId: userId },
        data: { reporterId: null, reportedBy: 'Deleted user' },
      }),
      prisma.user.delete({ where: { id: userId } }),
    ]);
    return deletedJobs.count;
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String(err.code)
        : undefined;
    if (code === 'P2025') {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }
    console.error('Admin user hard-delete transaction failed', code ?? 'UNKNOWN');
    throw new AppError(
      500,
      'USER_DELETE_FAILED',
      'The account could not be deleted because related records could not be removed. No changes were committed.'
    );
  }
}

function serializeSocialUser(user: {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
  verified: boolean;
  authProvider: string;
  googleId: string | null;
  linkedinId: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatar: user.avatarUrl,
    role: user.role,
    isVerified: user.verified,
    authProvider: user.authProvider,
    googleId: user.googleId,
    linkedinId: user.linkedinId,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function createAdminRouter() {
  const router = Router();

  router.use(requireAuth);
  router.use('/overview', requireAdminPermission('overview'));
  router.use('/jobs', requireAdminPermission('job_moderation'));
  router.use('/users', requireAdminPermission('users'));
  router.use('/social-users', requireAdminPermission('social_users'));
  router.use('/reports', requireAdminPermission('reports'));
  router.use('/ads', requireAdminPermission('ads_manager'));
  router.use('/settings', requireAdminPermission('settings'));
  router.use('/transactions', requireAdminPermission('plans_revenue'));
  router.use('/recruiter-approvals', requireAdminPermission('recruiter_approvals'));
  router.use('/email-logs', requireAdminPermission('sent_emails'));
  router.use('/audit-logs', requireAdminPermission('audit_log'));
  router.use('/employees', requireAdminPermission('employees'));

  router.get('/overview', async (_req, res, next) => {
    try {
      const [totalUsers, liveJobs, pendingJobs, pendingRecruiters, openReports] =
        await Promise.all([
          prisma.user.count(),
          prisma.job.count({ where: { moderationStatus: 'Live' } }),
          prisma.job.count({ where: { moderationStatus: 'Pending' } }),
          prisma.user.count({ where: { role: 'recruiter', approvalStatus: 'pending_approval' } }),
          prisma.report.count({ where: { status: { in: ['Open', 'Reviewing'] } } }),
        ]);
      res.json({ totalUsers, liveJobs, pendingJobs, pendingRecruiters, openReports });
    } catch (err) {
      next(err);
    }
  });

  // ---- TRAFFIC & USER GROWTH TRENDS (1d / 7d / 1y) ----
  router.get('/overview/trends', async (req, res, next) => {
    try {
      const querySchema = z.object({
        range: z.enum(['1d', '7d', '1y']).optional().default('7d'),
        role: z.enum(['all', 'seeker', 'recruiter']).optional().default('all'),
      });
      const { range, role } = querySchema.parse(req.query);

      const now = new Date();
      interface TrendBucket {
        key: string;
        label: string;
        start: Date;
        end: Date;
        count: number;
      }

      const buildBuckets = (): TrendBucket[] => {
        const list: TrendBucket[] = [];
        if (range === '1d') {
          const endHour = new Date(now);
          endHour.setMinutes(0, 0, 0);
          for (let i = 23; i >= 0; i -= 1) {
            const start = new Date(endHour.getTime() - i * 60 * 60 * 1000);
            const end = new Date(start.getTime() + 60 * 60 * 1000);
            const label = start.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            });
            list.push({
              key: start.toISOString(),
              label,
              start,
              end,
              count: 0,
            });
          }
        } else if (range === '7d') {
          const todayStart = new Date(now);
          todayStart.setHours(0, 0, 0, 0);
          for (let i = 6; i >= 0; i -= 1) {
            const start = new Date(todayStart.getTime() - i * 24 * 60 * 60 * 1000);
            const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
            const label = start.toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
            });
            list.push({
              key: start.toISOString(),
              label,
              start,
              end,
              count: 0,
            });
          }
        } else {
          // 1y: last 12 calendar months
          for (let i = 11; i >= 0; i -= 1) {
            const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
            const label = start.toLocaleDateString('en-IN', {
              month: 'short',
              year: '2-digit',
            });
            list.push({
              key: start.toISOString(),
              label,
              start,
              end,
              count: 0,
            });
          }
        }
        return list;
      };

      const trafficBuckets = buildBuckets();
      const userBuckets = buildBuckets();
      const rangeStart = trafficBuckets[0].start;
      const rangeEnd = trafficBuckets[trafficBuckets.length - 1].end;

      const userRoleFilter: Prisma.UserWhereInput =
        role === 'all'
          ? { role: { in: ['seeker', 'recruiter'] } }
          : { role };

      const [visitors, users, allTimeUsers, allTimeVisitors] = await Promise.all([
        prisma.siteVisitor.findMany({
          where: { createdAt: { gte: rangeStart, lt: rangeEnd } },
          select: { createdAt: true },
        }),
        prisma.user.findMany({
          where: {
            ...userRoleFilter,
            createdAt: { gte: rangeStart, lt: rangeEnd },
          },
          select: { createdAt: true },
        }),
        prisma.user.count({ where: userRoleFilter }),
        prisma.siteVisitor.count(),
      ]);

      const incrementBucket = (buckets: TrendBucket[], timestamp: Date) => {
        const ms = timestamp.getTime();
        for (const bucket of buckets) {
          if (ms >= bucket.start.getTime() && ms < bucket.end.getTime()) {
            bucket.count += 1;
            return;
          }
        }
      };

      for (const v of visitors) incrementBucket(trafficBuckets, v.createdAt);
      for (const u of users) incrementBucket(userBuckets, u.createdAt);

      res.json({
        range,
        role,
        traffic: {
          total: visitors.length,
          allTimeTotal: allTimeVisitors,
          buckets: trafficBuckets.map(({ label, count }) => ({ label, count })),
        },
        users: {
          total: users.length,
          allTimeTotal: allTimeUsers,
          buckets: userBuckets.map(({ label, count }) => ({ label, count })),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/employees', async (_req, res, next) => {
    try {
      const items = await prisma.user.findMany({
        where: { role: 'employee' },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          permissions: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      res.json({
        items: items.map((item) => ({
          ...item,
          permissions: normalizeAdminPermissions(item.permissions),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/employees', requireRole('admin'), async (req, res, next) => {
    try {
      const data = createEmployeeSchema.parse(req.body);
      if (await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } })) {
        throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
      }
      const item = await prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: await hashPassword(data.password),
          role: 'employee',
          permissions: data.permissions,
          isActive: data.isActive,
          verified: true,
          emailVerified: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          permissions: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      await logAdminAction(req.user!, 'EMPLOYEE_CREATE', 'User', item.id, `Created employee ${item.email}`);
      res.status(201).json({
        employee: {
          ...item,
          permissions: normalizeAdminPermissions(item.permissions),
        },
      });
    } catch (err) {
      if (isPrismaUniqueConstraintError(err)) {
        next(new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists'));
        return;
      }
      next(err);
    }
  });

  router.patch('/employees/:id', requireRole('admin'), async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const data = updateEmployeeSchema.parse(req.body);
      const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, name: true, email: true, role: true, permissions: true, isActive: true },
      });
      if (!existing || existing.role !== 'employee') {
        throw new AppError(404, 'EMPLOYEE_NOT_FOUND', 'Employee not found');
      }
      if (data.email && data.email !== existing.email) {
        const duplicate = await prisma.user.findUnique({
          where: { email: data.email },
          select: { id: true },
        });
        if (duplicate) {
          throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
        }
      }
      const updated = await prisma.user.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.email !== undefined ? { email: data.email } : {}),
          ...(data.permissions !== undefined ? { permissions: data.permissions } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
          ...(data.password !== undefined ? { passwordHash: await hashPassword(data.password) } : {}),
          ...(data.isActive !== undefined && data.isActive !== existing.isActive
            ? { tokenVersion: { increment: 1 } }
            : {}),
          ...(data.password !== undefined ? { tokenVersion: { increment: 1 } } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          permissions: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      const logEntries: { action: string; details: string }[] = [];
      if (
        data.permissions !== undefined &&
        JSON.stringify(existing.permissions) !== JSON.stringify(data.permissions)
      ) {
        logEntries.push({
          action: 'EMPLOYEE_PERMISSION_UPDATE',
          details: `${existing.email}: updated section permissions`,
        });
      }
      if (data.isActive !== undefined && data.isActive !== existing.isActive) {
        logEntries.push({
          action: data.isActive ? 'EMPLOYEE_ENABLE' : 'EMPLOYEE_DISABLE',
          details: `${existing.email}: ${existing.isActive ? 'active' : 'disabled'} -> ${data.isActive ? 'active' : 'disabled'}`,
        });
      }
      if (data.password !== undefined) {
        logEntries.push({
          action: 'EMPLOYEE_PASSWORD_RESET',
          details: `${existing.email}: temporary password reset`,
        });
      }
      const otherChanges = Object.keys(data).filter(
        (key) => !['permissions', 'isActive', 'password'].includes(key)
      );
      if (otherChanges.length > 0) {
        logEntries.push({
          action: 'EMPLOYEE_UPDATE',
          details: `${existing.email}: updated ${otherChanges.join(', ')}`,
        });
      }
      await Promise.all(
        logEntries.map(({ action, details }) =>
          logAdminAction(req.user!, action, 'User', id, details)
        )
      );
      res.json({
        employee: {
          ...updated,
          permissions: normalizeAdminPermissions(updated.permissions),
        },
      });
    } catch (err) {
      if (isPrismaUniqueConstraintError(err)) {
        next(new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists'));
        return;
      }
      next(err);
    }
  });

  router.delete('/employees/:id', requireRole('admin'), async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, name: true, email: true, role: true },
      });
      if (!existing || existing.role !== 'employee') {
        throw new AppError(404, 'EMPLOYEE_NOT_FOUND', 'Employee not found');
      }
      await hardDeleteUserAccount(id);
      await logAdminAction(req.user!, 'EMPLOYEE_DELETE', 'User', id, `Deleted employee ${existing.email}`);
      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  const loadAdminUserProfile = async (id: string) => {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        verified: true,
        emailVerified: true,
        approvalStatus: true,
        companyName: true,
        companyWebsite: true,
        rejectionReason: true,
        requestedAt: true,
        approvedAt: true,
        city: true,
        joinedAt: true,
        avatarUrl: true,
      },
    });
    if (!user) return null;

    const [profile, resumeRows, profileCompletion] = await Promise.all([
      prisma.userProfile.findUnique({
        where: { userId: id },
        select: {
          headline: true,
          bio: true,
          location: true,
          phone: true,
          currentRole: true,
          currentCompany: true,
          companyLegalName: true,
          companyLogoUrl: true,
          companyIndustry: true,
          companySize: true,
          companyType: true,
          companyAddress: true,
          companyState: true,
          companyPinCode: true,
          companyAbout: true,
          linkedinUrl: true,
          portfolioUrl: true,
          summary: true,
          preferredLocations: true,
          preferredRole: true,
          preferredSalary: true,
          preferredShift: true,
          jobType: true,
          employmentType: true,
          totalExperience: true,
          currentSalary: true,
          noticePeriod: true,
          skills: true,
          openToWork: true,
          resumeName: true,
          resumeSize: true,
          resumeUrl: true,
        },
      }),
      prisma.userResume.findMany({
        where: { userId: id },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          displayName: true,
          fileSize: true,
          createdAt: true,
        },
      }),
      loadUserProfileCompletion(id),
    ]);

    const encodedUserId = encodeURIComponent(id);
    const resumes =
      resumeRows.length > 0
        ? resumeRows.map((r) => ({
            id: r.id,
            displayName: r.displayName,
            fileSize: r.fileSize,
            createdAt: r.createdAt.toISOString(),
            downloadUrl: `/api/profile/resumes/${encodedUserId}/${encodeURIComponent(r.id)}`,
          }))
        : profile?.resumeUrl
          ? [
              {
                id: 'primary',
                displayName: profile.resumeName || 'Resume',
                fileSize: profile.resumeSize || '',
                createdAt: '',
                downloadUrl: `/api/profile/resumes/${encodedUserId}`,
              },
            ]
          : [];

    return {
      ...user,
      companyName: user.companyName || profile?.currentCompany || '',
      companyWebsite: user.companyWebsite || profile?.portfolioUrl || '',
      requestedAt: user.requestedAt ? user.requestedAt.toISOString() : null,
      approvedAt: user.approvedAt ? user.approvedAt.toISOString() : null,
      profileCompletion,
      resumes,
      profile: {
        headline: profile?.headline ?? '',
        bio: profile?.bio ?? '',
        location: profile?.location || user.city,
        phone: profile?.phone ?? '',
        currentRole: profile?.currentRole ?? '',
        currentCompany: profile?.currentCompany || user.companyName || '',
        companyName: user.companyName || profile?.currentCompany || '',
        companyWebsite: user.companyWebsite || profile?.portfolioUrl || '',
        companyLegalName: profile?.companyLegalName ?? '',
        companyLogoUrl: profile?.companyLogoUrl ?? '',
        companyIndustry: profile?.companyIndustry ?? '',
        companySize: profile?.companySize ?? '',
        companyType: profile?.companyType ?? '',
        companyAddress: profile?.companyAddress ?? '',
        companyState: profile?.companyState ?? '',
        companyPinCode: profile?.companyPinCode ?? '',
        companyAbout: profile?.companyAbout ?? '',
        linkedinUrl: profile?.linkedinUrl ?? '',
        summary: profile?.summary ?? '',
        preferredLocations: profile?.preferredLocations ?? [],
        preferredRole: profile?.preferredRole ?? '',
        preferredSalary: profile?.preferredSalary ?? '',
        preferredShift: profile?.preferredShift ?? '',
        jobType: profile?.jobType ?? '',
        employmentType: profile?.employmentType ?? '',
        totalExperience: profile?.totalExperience ?? '',
        currentSalary: profile?.currentSalary ?? '',
        noticePeriod: profile?.noticePeriod ?? '',
        skills: profile?.skills ?? [],
        openToWork: profile?.openToWork ?? true,
      },
    };
  };

  // ---- JOBS MODERATION ----
  router.get('/jobs', async (_req, res, next) => {
    try {
      const jobs = await prisma.job.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { applications: true } },
          applications: {
            where: { status: 'Hired' },
            select: { id: true },
          },
        },
      });
      res.json({
        items: jobs.map((j) => ({
          ...serializeJob(j, { includeHrEmail: true }),
          applicantsCount: j._count.applications,
          hiredCount: j.applications.length,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  // Admin: post an external / curated job with optional official HR email & slug
  router.post('/jobs', async (req, res, next) => {
    try {
      const data = adminCreateJobSchema.parse(req.body);
      const baseSlug = slugifyJobTitle(data.slug || data.title, data.slug ? undefined : data.company) || `job-${Date.now()}`;
      let uniqueSlug = baseSlug;
      const existingSlug = await prisma.job.findUnique({
        where: { slug: uniqueSlug },
        select: { id: true },
      });
      if (existingSlug) {
        uniqueSlug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
      }

      const job = await prisma.job.create({
        data: {
          title: data.title,
          company: data.company,
          companyLogoUrl: data.companyLogoUrl || null,
          monogram: makeMonogram(data.company),
          location: data.location,
          workMode: workModeFromApi(data.workMode),
          salary: data.salaryNegotiable ? 'Salary as per market standards & talent' : formatSalaryRange(data.minSalary, data.maxSalary),
          salaryNegotiable: data.salaryNegotiable,
          minSalary: data.minSalary,
          maxSalary: data.maxSalary,
          experience: data.experience,
          match: 92,
          category: data.category || null,
          skills: data.skills,
          postedAgo: 'Just now',
          hiringGroup: data.hiringGroup,
          description: data.description,
          hrEmail: data.hr_email || null,
          slug: uniqueSlug,
          moderationStatus: 'Live',
          featured: false,
          recruiterId: req.user!.id,
        },
      });

      await logAdminAction(
        req.user!,
        'JOB_CREATE',
        'Job',
        String(job.id),
        `Posted curated job "${job.title}" (${job.company})${job.hrEmail ? ` [HR forwarding enabled]` : ''}`
      );

      res.status(201).json({ job: serializeJob(job, { includeHrEmail: true }) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/jobs/:id/moderate', async (req, res, next) => {
    try {
      const { id } = jobIdParamSchema.parse(req.params);
      const { status } = moderateJobSchema.parse(req.body);

      const existing = await prisma.job.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
      }

      const updated = await prisma.job.update({
        where: { id },
        data: { moderationStatus: status },
      });

      await logAdminAction(
        req.user!,
        'JOB_MODERATE',
        'Job',
        String(id),
        `${existing.title}: ${existing.moderationStatus} -> ${status}`
      );

      res.json({ job: serializeJob(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/jobs/:id/feature', async (req, res, next) => {
    try {
      const { id } = jobIdParamSchema.parse(req.params);
      const body = featureJobSchema.parse(req.body ?? {});

      const existing = await prisma.job.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
      }

      const nextFeatured = body.featured ?? !existing.featured;
      const updated = await prisma.job.update({
        where: { id },
        data: { featured: nextFeatured },
      });

      await logAdminAction(
        req.user!,
        'JOB_FEATURE',
        'Job',
        String(id),
        `${existing.title}: featured=${nextFeatured}`
      );

      res.json({ job: serializeJob(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/jobs/:id', async (req, res, next) => {
    try {
      const { id } = jobIdParamSchema.parse(req.params);
      const existing = await prisma.job.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
      }

      await prisma.job.delete({ where: { id } });
      await logAdminAction(
        req.user!,
        'JOB_DELETE',
        'Job',
        String(id),
        `Deleted "${existing.title}" at ${existing.company}`
      );

      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  // ---- USERS MANAGEMENT ----
  router.get('/users', async (req, res, next) => {
    try {
      const query = listUsersQuerySchema.parse(req.query);
      const where: Prisma.UserWhereInput = {};
      if (query.role) where.role = query.role;
      else if (req.user!.role === 'employee') where.role = { not: 'employee' };
      if (query.status) where.status = query.status;
      if (query.q) {
        where.OR = [
          { name: { contains: query.q, mode: 'insensitive' } },
          { email: { contains: query.q, mode: 'insensitive' } },
          { city: { contains: query.q, mode: 'insensitive' } },
        ];
      }

      const users = await prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          verified: true,
          emailVerified: true,
          approvalStatus: true,
          companyName: true,
          companyWebsite: true,
          rejectionReason: true,
          requestedAt: true,
          approvedAt: true,
          city: true,
          state: true,
          joinedAt: true,
          profile: {
            select: {
              headline: true,
              bio: true,
              location: true,
              phone: true,
              currentRole: true,
              currentCompany: true,
              companyLegalName: true,
              companyLogoUrl: true,
              companyIndustry: true,
              companySize: true,
              companyType: true,
              companyAddress: true,
              companyState: true,
              companyPinCode: true,
              companyAbout: true,
              summary: true,
              preferredLocations: true,
              preferredRole: true,
              skills: true,
              experience: true,
              education: true,
              resumeName: true,
              resumeUrl: true,
              githubUrl: true,
              linkedinUrl: true,
              portfolioUrl: true,
            },
          },
          _count: { select: { resumes: true } },
        },
      });

      const items = users.map(({ profile, _count, ...u }) => ({
        ...u,
        profileCompletion: getProfileCompletionPercent(
          u.name,
          profile,
          _count.resumes > 0 || Boolean(profile?.resumeUrl),
          {
            role: u.role,
            companyName: u.companyName,
            companyWebsite: u.companyWebsite,
            city: u.city,
            state: u.state,
          }
        ),
      }));

      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  // ---- CANDIDATE APPLICATIONS ACTIVITY ----
  router.get('/users/applications', async (req, res, next) => {
    try {
      const querySchema = z.object({
        q: z.string().trim().max(120).optional(),
        activity: z.enum(['all', 'active', 'inactive']).optional().default('all'),
      });
      const query = querySchema.parse(req.query);

      const where: Prisma.UserWhereInput = { role: 'seeker' };
      if (query.q) {
        where.OR = [
          { name: { contains: query.q, mode: 'insensitive' } },
          { email: { contains: query.q, mode: 'insensitive' } },
          { city: { contains: query.q, mode: 'insensitive' } },
        ];
      }

      const candidates = await prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          city: true,
          status: true,
          verified: true,
          joinedAt: true,
          lastSeenAt: true,
          applications: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              jobId: true,
              status: true,
              appliedDate: true,
              createdAt: true,
              job: {
                select: {
                  id: true,
                  title: true,
                  company: true,
                  location: true,
                  workMode: true,
                },
              },
            },
          },
        },
      });

      const mapped = candidates
        .map((c) => ({
          id: c.id,
          name: c.name,
          email: c.email,
          avatarUrl: c.avatarUrl,
          city: c.city,
          status: c.status,
          verified: c.verified,
          joinedAt: c.joinedAt,
          lastSeenAt: c.lastSeenAt ? c.lastSeenAt.toISOString() : null,
          applicationsCount: c.applications.length,
          applications: c.applications.map((a) => ({
            id: a.id,
            jobId: a.jobId,
            jobTitle: a.job.title,
            company: a.job.company,
            location: a.job.location,
            workMode: a.job.workMode === 'OnSite' ? 'On-site' : a.job.workMode,
            status: a.status,
            appliedDate: a.appliedDate,
            createdAt: a.createdAt.toISOString(),
          })),
        }))
        .sort((a, b) => {
          if (b.applicationsCount !== a.applicationsCount) {
            return b.applicationsCount - a.applicationsCount;
          }
          const aTime = a.lastSeenAt ? new Date(a.lastSeenAt).getTime() : 0;
          const bTime = b.lastSeenAt ? new Date(b.lastSeenAt).getTime() : 0;
          return bTime - aTime;
        });

      const activeCandidates = mapped.filter((c) => c.applicationsCount > 0).length;
      const inactiveCandidates = mapped.length - activeCandidates;
      const totalApplications = mapped.reduce((sum, c) => sum + c.applicationsCount, 0);

      const items =
        query.activity === 'active'
          ? mapped.filter((c) => c.applicationsCount > 0)
          : query.activity === 'inactive'
            ? mapped.filter((c) => c.applicationsCount === 0)
            : mapped;

      res.json({
        summary: {
          totalCandidates: mapped.length,
          activeCandidates,
          inactiveCandidates,
          totalApplications,
        },
        items,
      });
    } catch (err) {
      next(err);
    }
  });

  // ---- SOCIAL USERS ----
  router.get('/social-users', async (req, res, next) => {
    try {
      const query = socialUsersQuerySchema.parse(req.query);
      const socialWhere: Prisma.UserWhereInput = {
        OR: [
          { authProvider: { in: ['google', 'linkedin'] } },
          { googleId: { not: null } },
          { linkedinId: { not: null } },
        ],
      };
      const filters: Prisma.UserWhereInput[] = [socialWhere];

      if (query.provider === 'google') {
        filters.push({
          OR: [
            { authProvider: 'google' },
            { googleId: { not: null } },
          ],
        });
      } else if (query.provider === 'linkedin') {
        filters.push({
          OR: [
            { authProvider: 'linkedin' },
            { linkedinId: { not: null } },
          ],
        });
      }

      if (query.search) {
        filters.push({
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { googleId: { contains: query.search, mode: 'insensitive' } },
            { linkedinId: { contains: query.search, mode: 'insensitive' } },
          ],
        });
      }

      const where: Prisma.UserWhereInput = { AND: filters };
      const googleWhere: Prisma.UserWhereInput = {
        AND: [
          socialWhere,
          {
            OR: [
              { authProvider: 'google' },
              { googleId: { not: null } },
            ],
          },
        ],
      };
      const linkedinWhere: Prisma.UserWhereInput = {
        AND: [
          socialWhere,
          {
            OR: [
              { authProvider: 'linkedin' },
              { linkedinId: { not: null } },
            ],
          },
        ],
      };
      const skip = (query.page - 1) * query.limit;
      const [users, total, googleCount, linkedinCount, filteredTotal] =
        await Promise.all([
          prisma.user.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip,
            take: query.limit,
            select: {
              id: true,
              name: true,
              email: true,
              avatarUrl: true,
              role: true,
              verified: true,
              authProvider: true,
              googleId: true,
              linkedinId: true,
              createdAt: true,
              updatedAt: true,
            },
          }),
          prisma.user.count({ where: socialWhere }),
          prisma.user.count({ where: googleWhere }),
          prisma.user.count({ where: linkedinWhere }),
          prisma.user.count({ where }),
        ]);

      res.json({
        items: users.map(serializeSocialUser),
        total,
        googleCount,
        linkedinCount,
        pagination: {
          page: query.page,
          limit: query.limit,
          total: filteredTotal,
          totalPages: Math.ceil(filteredTotal / query.limit),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/social-users/:id', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const data = socialUserUpdateSchema.parse(req.body ?? {});
      const existing = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          verified: true,
          authProvider: true,
          googleId: true,
          linkedinId: true,
        },
      });
      if (!existing || !isSocialUser(existing)) {
        throw new AppError(404, 'SOCIAL_USER_NOT_FOUND', 'Social user not found');
      }
      if (
        req.user!.role !== 'admin' &&
        (existing.role === 'admin' || data.role === 'admin')
      ) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Only admins can change admin account records'
        );
      }

      if (data.email && data.email !== existing.email) {
        const emailOwner = await prisma.user.findUnique({
          where: { email: data.email },
          select: { id: true },
        });
        if (emailOwner && emailOwner.id !== id) {
          throw new AppError(
            409,
            'SOCIAL_USER_CONFLICT',
            'That email address is already in use'
          );
        }
      }

      const nextGoogleId =
        data.googleId !== undefined ? data.googleId : existing.googleId;
      const nextLinkedinId =
        data.linkedinId !== undefined ? data.linkedinId : existing.linkedinId;

      const assertProviderIdAvailable = async (
        provider: 'google' | 'linkedin',
        providerId: string | null
      ) => {
        if (!providerId) return;
        const [owner, oauthAccount] = await Promise.all([
          prisma.user.findUnique({
            where:
              provider === 'google'
                ? { googleId: providerId }
                : { linkedinId: providerId },
            select: { id: true },
          }),
          prisma.oAuthAccount.findUnique({
            where: {
              provider_providerUserId: {
                provider,
                providerUserId: providerId,
              },
            },
            select: { userId: true },
          }),
        ]);
        if (
          (owner && owner.id !== id) ||
          (oauthAccount && oauthAccount.userId !== id)
        ) {
          throw new AppError(
            409,
            'SOCIAL_USER_CONFLICT',
            `That ${provider === 'google' ? 'Google' : 'LinkedIn'} ID is already linked to another user`
          );
        }
      };
      await Promise.all([
        data.googleId !== undefined
          ? assertProviderIdAvailable('google', data.googleId)
          : Promise.resolve(),
        data.linkedinId !== undefined
          ? assertProviderIdAvailable('linkedin', data.linkedinId)
          : Promise.resolve(),
      ]);

      let authProvider = existing.authProvider;
      if (authProvider === 'local') {
        authProvider = nextGoogleId
          ? 'google'
          : nextLinkedinId
            ? 'linkedin'
            : 'local';
      } else if (authProvider === 'google' && !nextGoogleId) {
        authProvider = nextLinkedinId ? 'linkedin' : 'local';
      } else if (authProvider === 'linkedin' && !nextLinkedinId) {
        authProvider = nextGoogleId ? 'google' : 'local';
      }

      const userUpdates: Prisma.UserUpdateInput = {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.role !== undefined ? { role: data.role } : {}),
        ...(data.isVerified !== undefined ? { verified: data.isVerified } : {}),
        ...(data.googleId !== undefined ? { googleId: data.googleId } : {}),
        ...(data.linkedinId !== undefined ? { linkedinId: data.linkedinId } : {}),
        ...(authProvider !== existing.authProvider ? { authProvider } : {}),
      };
      const transactionOperations: Prisma.PrismaPromise<unknown>[] = [];
      if (data.googleId !== undefined) {
        transactionOperations.push(
          prisma.oAuthAccount.deleteMany({ where: { userId: id, provider: 'google' } })
        );
        if (data.googleId) {
          transactionOperations.push(
            prisma.oAuthAccount.create({
              data: {
                provider: 'google',
                providerUserId: data.googleId,
                userId: id,
              },
            })
          );
        }
      }
      if (data.linkedinId !== undefined) {
        transactionOperations.push(
          prisma.oAuthAccount.deleteMany({ where: { userId: id, provider: 'linkedin' } })
        );
        if (data.linkedinId) {
          transactionOperations.push(
            prisma.oAuthAccount.create({
              data: {
                provider: 'linkedin',
                providerUserId: data.linkedinId,
                userId: id,
              },
            })
          );
        }
      }
      transactionOperations.push(prisma.user.update({ where: { id }, data: userUpdates }));
      await prisma.$transaction(transactionOperations);

      const updated = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          role: true,
          verified: true,
          authProvider: true,
          googleId: true,
          linkedinId: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      if (!updated) {
        throw new AppError(404, 'SOCIAL_USER_NOT_FOUND', 'Social user not found');
      }

      await logAdminAction(
        req.user!,
        'SOCIAL_USER_UPDATE',
        'User',
        id,
        `${existing.email}: updated ${Object.keys(data).join(', ')}`
      );
      res.json({ user: serializeSocialUser(updated) });
    } catch (err) {
      if (isPrismaUniqueConstraintError(err)) {
        next(
          new AppError(
            409,
            'SOCIAL_USER_CONFLICT',
            'Email or provider ID is already in use'
          )
        );
        return;
      }
      next(err);
    }
  });

  router.delete('/social-users/:id', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      if (id === req.user!.id) {
        throw new AppError(
          400,
          'CANNOT_MODIFY_SELF',
          'Admins cannot delete their own account'
        );
      }

      const existing = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          authProvider: true,
          googleId: true,
          linkedinId: true,
          avatarUrl: true,
          profile: { select: { photoUrl: true, resumeUrl: true } },
          resumes: { select: { storedName: true } },
        },
      });
      if (!existing || !isSocialUser(existing)) {
        throw new AppError(404, 'SOCIAL_USER_NOT_FOUND', 'Social user not found');
      }
      if (existing.role === 'admin') {
        throw new AppError(
          400,
          'CANNOT_MODIFY_ADMIN',
          'Admin accounts cannot be deleted from this panel'
        );
      }
      if (existing.role === 'employee' && req.user!.role !== 'admin') {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Employee accounts can only be deleted by an admin'
        );
      }

      const deletedJobsCount = await hardDeleteUserAccount(id);
      const resumePaths = [
        existing.profile?.resumeUrl,
        ...existing.resumes.map((r) => r.storedName),
      ];
      await Promise.all([
        deleteAvatarFromR2ByUrl(existing.avatarUrl),
        deleteObjectsFromR2(getPrivateBucket(), resumePaths),
        deleteUploadedFile(PHOTOS_DIR, existing.profile?.photoUrl),
        deleteUploadedFile(RESUMES_DIR, existing.profile?.resumeUrl),
      ]);
      await logAdminAction(
        req.user!,
        'SOCIAL_USER_DELETE',
        'User',
        id,
        `Deleted social user ${existing.email}${deletedJobsCount > 0 ? ` and ${deletedJobsCount} posted job(s)` : ''}`
      );
      res.json({ deleted: true, id, deletedJobsCount });
    } catch (err) {
      next(err);
    }
  });

  // Admin <-> User direct chat (shared across admins/employees, mirrored to email)
  router.get('/users/:id/messages', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const user = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          city: true,
          status: true,
        },
      });
      if (!user || (req.user!.role === 'employee' && user.role === 'employee')) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }

      const [messages] = await Promise.all([
        prisma.message.findMany({
          where: {
            OR: [
              {
                recipientId: user.id,
                sender: { role: { in: ['admin', 'employee'] } },
              },
              {
                senderId: user.id,
                recipient: { role: { in: ['admin', 'employee'] } },
              },
            ],
          },
          orderBy: { createdAt: 'asc' },
          take: 200,
          select: {
            id: true,
            senderId: true,
            recipientId: true,
            body: true,
            readAt: true,
            createdAt: true,
            sender: {
              select: { id: true, name: true, role: true, avatarUrl: true },
            },
          },
        }),
        prisma.message.updateMany({
          where: {
            senderId: user.id,
            recipient: { role: { in: ['admin', 'employee'] } },
            readAt: null,
          },
          data: { readAt: new Date() },
        }),
      ]);

      res.json({
        user,
        messages: messages.map((m) => ({
          id: m.id,
          senderId: m.senderId,
          recipientId: m.recipientId,
          body: m.body,
          readAt: m.readAt ? m.readAt.toISOString() : null,
          createdAt: m.createdAt.toISOString(),
          sender: m.sender,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/users/:id/messages', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      if (id === req.user!.id) {
        throw new AppError(
          400,
          'CANNOT_MESSAGE_SELF',
          'You cannot send a message to yourself'
        );
      }
      const parsed = adminChatMessageSchema.parse(req.body);

      const user = await prisma.user.findUnique({
        where: { id },
        select: { id: true, name: true, email: true, role: true },
      });
      if (!user || (req.user!.role === 'employee' && user.role === 'employee')) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }

      const created = await prisma.message.create({
        data: {
          senderId: req.user!.id,
          recipientId: user.id,
          body: parsed.body,
        },
        select: {
          id: true,
          senderId: true,
          recipientId: true,
          body: true,
          readAt: true,
          createdAt: true,
          sender: {
            select: { id: true, name: true, role: true, avatarUrl: true },
          },
        },
      });

      const safeName = escapeHtml(user.name || 'there');
      const safeBodyHtml = escapeHtml(parsed.body).replace(/\n/g, '<br/>');
      const subject = 'Message from MileHunt Admin Team';
      let emailSent = false;
      try {
        await sendEmail({
          to: user.email,
          subject,
          template: 'admin_user_message',
          text: `Hi ${user.name || 'there'},\n\nYou have a new message from the MileHunt Admin team:\n\n${parsed.body}\n\nPlease reply directly to this email if needed.\n\n— MileHunt Team`,
          html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E2E8F0;border-radius:12px;">
            <h2 style="margin:0 0 12px;color:#0E2239;">Mile<span style="color:#F25C19;">Hunt</span> Admin Team</h2>
            <p style="margin:0 0 12px;color:#334155;">Hi ${safeName},</p>
            <p style="margin:0 0 12px;color:#334155;">The MileHunt Admin team sent you a message:</p>
            <div style="background:#F8FAFC;border-left:4px solid #F25C19;padding:14px 16px;border-radius:8px;color:#0E2239;font-size:14px;line-height:1.6;">${safeBodyHtml}</div>
            <p style="margin:16px 0 0;font-size:12px;color:#64748B;">Please reply directly to this email if you have any questions or updates.</p>
          </div>`,
        });
        emailSent = true;
      } catch (emailErr) {
        console.error('Failed to email admin user message:', emailErr);
      }

      res.status(201).json({
        emailSent,
        message: {
          id: created.id,
          senderId: created.senderId,
          recipientId: created.recipientId,
          body: created.body,
          readAt: created.readAt ? created.readAt.toISOString() : null,
          createdAt: created.createdAt.toISOString(),
          sender: created.sender,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/users/:id/profile', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const user = await loadAdminUserProfile(id);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/users/:id/profile', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const data = adminUserProfileUpdateSchema.parse(req.body ?? {});
      const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, email: true },
      });
      if (!existing) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }

      const {
        name,
        location,
        companyName,
        companyWebsite,
        ...profileUpdates
      } = data;
      const resolvedCompanyName = companyName ?? profileUpdates.currentCompany;
      const userUpdates: Prisma.UserUpdateInput = {};
      if (name !== undefined) userUpdates.name = name;
      if (location !== undefined) {
        const parsedLocation = parseIndiaLocation(location);
        userUpdates.city = parsedLocation.city;
        if (profileUpdates.companyState === undefined) {
          userUpdates.state = parsedLocation.state;
        }
      }
      if (profileUpdates.companyState !== undefined) {
        userUpdates.state = profileUpdates.companyState;
      }
      if (resolvedCompanyName !== undefined) {
        userUpdates.companyName = resolvedCompanyName;
      }
      if (companyWebsite !== undefined) {
        userUpdates.companyWebsite = companyWebsite;
      }
      if (Object.keys(userUpdates).length > 0) {
        await prisma.user.update({ where: { id }, data: userUpdates });
      }
      const nextProfileFields = {
        ...profileUpdates,
        ...(location !== undefined ? { location } : {}),
        ...(resolvedCompanyName !== undefined
          ? { currentCompany: resolvedCompanyName }
          : {}),
        ...(companyWebsite !== undefined
          ? { portfolioUrl: companyWebsite }
          : {}),
      };
      if (Object.keys(nextProfileFields).length > 0) {
        await prisma.userProfile.upsert({
          where: { userId: id },
          update: nextProfileFields,
          create: {
            userId: id,
            ...nextProfileFields,
          },
        });
      }

      await logAdminAction(
        req.user!,
        'USER_PROFILE_UPDATE',
        'User',
        id,
        `${existing.email}: updated ${Object.keys(data).join(', ') || 'profile'}`
      );

      const user = await loadAdminUserProfile(id);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/users/:id/verify', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const body = verifyUserSchema.parse(req.body ?? {});

      const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, email: true, verified: true },
      });
      if (!existing) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }

      const nextVerified = body.verified ?? !existing.verified;
      const updated = await prisma.user.update({
        where: { id },
        data: { verified: nextVerified },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          verified: true,
          city: true,
          joinedAt: true,
        },
      });

      await logAdminAction(
        req.user!,
        'USER_VERIFY',
        'User',
        id,
        `${existing.email}: verified=${nextVerified}`
      );

      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/users/:id/suspend', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      if (id === req.user!.id) {
        throw new AppError(
          400,
          'CANNOT_MODIFY_SELF',
          'Admins cannot suspend their own account'
        );
      }

      const body = suspendUserSchema.parse(req.body ?? {});
      const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, email: true, role: true, status: true },
      });
      if (!existing) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      if (existing.role === 'admin') {
        throw new AppError(
          400,
          'CANNOT_MODIFY_ADMIN',
          'Admin accounts cannot be suspended from this panel'
        );
      }

      const nextStatus =
        body.status ?? (existing.status === 'Active' ? 'Suspended' : 'Active');

      const updated = await prisma.user.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(nextStatus === 'Suspended'
            ? { tokenVersion: { increment: 1 } }
            : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          verified: true,
          city: true,
          joinedAt: true,
        },
      });

      await logAdminAction(
        req.user!,
        nextStatus === 'Suspended' ? 'USER_SUSPEND' : 'USER_UNSUSPEND',
        'User',
        id,
        `${existing.email}: ${existing.status} -> ${nextStatus}`
      );

      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/users/:id', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      if (id === req.user!.id) {
        throw new AppError(
          400,
          'CANNOT_MODIFY_SELF',
          'Admins cannot delete their own account'
        );
      }

      const existing = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          role: true,
          avatarUrl: true,
          profile: { select: { photoUrl: true, resumeUrl: true } },
          resumes: { select: { storedName: true } },
        },
      });
      if (!existing) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      if (existing.role === 'admin') {
        throw new AppError(
          400,
          'CANNOT_MODIFY_ADMIN',
          'Admin accounts cannot be deleted from this panel'
        );
      }

      const deletedJobsCount = await hardDeleteUserAccount(id);
      const resumePaths = [
        existing.profile?.resumeUrl,
        ...existing.resumes.map((r) => r.storedName),
      ];
      await Promise.all([
        deleteAvatarFromR2ByUrl(existing.avatarUrl),
        deleteObjectsFromR2(getPrivateBucket(), resumePaths),
        deleteUploadedFile(PHOTOS_DIR, existing.profile?.photoUrl),
        deleteUploadedFile(RESUMES_DIR, existing.profile?.resumeUrl),
      ]);
      await logAdminAction(
        req.user!,
        'USER_DELETE',
        'User',
        id,
        `Deleted user ${existing.email}${deletedJobsCount > 0 ? ` and ${deletedJobsCount} posted job(s)` : ''}`
      );

      res.json({ deleted: true, id, deletedJobsCount });
    } catch (err) {
      next(err);
    }
  });

  // ---- REPORTS ----
  router.get('/reports', async (_req, res, next) => {
    try {
      const items = await prisma.report.findMany({
        orderBy: { id: 'desc' },
      });
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/reports/:id/status', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const { status } = reportStatusSchema.parse(req.body);

      const existing = await prisma.report.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
      }

      const updated = await prisma.report.update({
        where: { id },
        data: { status },
      });

      await logAdminAction(
        req.user!,
        'REPORT_STATUS_UPDATE',
        'Report',
        id,
        `${existing.status} -> ${status}`
      );

      res.json({ report: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reports/:id/reply', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const { message } = reportReplySchema.parse(req.body);
      const existing = await prisma.report.findUnique({
        where: { id },
        include: { reporter: { select: { email: true } } },
      });
      if (!existing) {
        throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
      }

      const emailFromReportedBy = /<([^<>\s]+@[^<>\s]+)>/.exec(
        existing.reportedBy
      )?.[1];
      const plainEmail = z.string().email().safeParse(existing.reportedBy.trim())
        .success
        ? existing.reportedBy.trim()
        : undefined;
      const recipient =
        existing.reporter?.email ?? emailFromReportedBy ?? plainEmail;
      if (!recipient) {
        throw new AppError(
          422,
          'REPORTER_EMAIL_UNAVAILABLE',
          'No reply email is available for this report'
        );
      }

      await sendEmail({
        to: recipient,
        replyTo: getEnv().SUPPORT_EMAIL,
        subject: `Re: ${existing.targetTitle}`,
        text: message,
        template: 'admin-report-reply',
      });
      await logAdminAction(
        req.user!,
        'REPORT_REPLY',
        'Report',
        id,
        `Reply sent to ${recipient}`
      );

      res.json({ sent: true });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/reports/:id', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const existing = await prisma.report.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
      }

      await prisma.report.delete({ where: { id } });
      await logAdminAction(
        req.user!,
        'REPORT_DELETE',
        'Report',
        id,
        `Deleted ${existing.targetType} report "${existing.targetTitle}"`
      );

      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  // ---- AD BANNERS ----
  router.post(
    '/ads/upload-image',
    adImageUpload.single('image'),
    async (req, res, next) => {
      try {
        if (!req.file) {
          throw new AppError(400, 'FILE_REQUIRED', 'Choose an image file to upload');
        }
        const detected = detectImageType(req.file.buffer);
        if (!detected) {
          throw new AppError(
            400,
            'INVALID_FILE_TYPE',
            'Only valid JPEG, PNG, or WebP images are allowed'
          );
        }
        if (isR2Configured()) {
          const uploaded = await uploadCompanyLogoToR2({
            buffer: req.file.buffer,
            ext: detected.ext,
            contentType: detected.mime,
          });
          res.status(201).json({ url: uploaded.url });
          return;
        }
        const stored = await prisma.companyLogo.create({
          data: {
            mimeType: detected.mime,
            data: new Uint8Array(req.file.buffer),
          },
        });
        res.status(201).json({ url: `/api/jobs/company-logo/${stored.id}` });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/ads', async (_req, res, next) => {
    try {
      const items = await prisma.adBanner.findMany({
        orderBy: { createdAt: 'desc' },
      });
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.post('/ads', async (req, res, next) => {
    try {
      const data = createAdSchema.parse(req.body);
      const ad = await prisma.adBanner.create({
        data: {
          id: `ad-${crypto.randomUUID()}`,
          title: data.title,
          subtitle: data.subtitle,
          imageUrl: data.imageUrl,
          linkUrl: data.linkUrl,
          active: data.active,
        },
      });

      await logAdminAction(
        req.user!,
        'AD_CREATE',
        'AdBanner',
        ad.id,
        `Created ad "${ad.title}"`
      );

      res.status(201).json({ ad });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/ads/:id', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const data = updateAdSchema.parse(req.body);

      const existing = await prisma.adBanner.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'AD_NOT_FOUND', 'Ad banner not found');
      }

      const ad = await prisma.adBanner.update({
        where: { id },
        data,
      });

      await logAdminAction(
        req.user!,
        'AD_UPDATE',
        'AdBanner',
        id,
        `Updated ad "${ad.title}"`
      );

      res.json({ ad });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/ads/:id/toggle', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const existing = await prisma.adBanner.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'AD_NOT_FOUND', 'Ad banner not found');
      }

      const ad = await prisma.adBanner.update({
        where: { id },
        data: { active: !existing.active },
      });

      await logAdminAction(
        req.user!,
        'AD_TOGGLE',
        'AdBanner',
        id,
        `${ad.title}: active=${ad.active}`
      );

      res.json({ ad });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/ads/:id', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const existing = await prisma.adBanner.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'AD_NOT_FOUND', 'Ad banner not found');
      }

      await prisma.adBanner.delete({ where: { id } });
      await logAdminAction(
        req.user!,
        'AD_DELETE',
        'AdBanner',
        id,
        `Deleted ad "${existing.title}"`
      );

      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  // ---- PLATFORM SETTINGS ----
  router.get('/settings', async (_req, res, next) => {
    try {
      const settings = await prisma.platformSetting.findUnique({
        where: { id: 1 },
      });
      res.json({
        settings: settings ?? {
          id: 1,
          autoApproveJobs: true,
          maintenanceMode: false,
          announcementBanner: '',
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/settings', async (req, res, next) => {
    try {
      const data = updateSettingsSchema.parse(req.body);
      const existing = await prisma.platformSetting.findUnique({
        where: { id: 1 },
      });

      const nextData = {
        autoApproveJobs: data.autoApproveJobs ?? existing?.autoApproveJobs ?? true,
        maintenanceMode: data.maintenanceMode ?? existing?.maintenanceMode ?? false,
        announcementBanner:
          data.announcementBanner ?? existing?.announcementBanner ?? '',
      };

      const settings = await prisma.platformSetting.upsert({
        where: { id: 1 },
        update: nextData,
        create: { id: 1, ...nextData },
      });

      await logAdminAction(
        req.user!,
        'SETTINGS_UPDATE',
        'PlatformSetting',
        '1',
        JSON.stringify(nextData)
      );

      res.json({ settings });
    } catch (err) {
      next(err);
    }
  });

  // ---- REAL TRANSACTIONS & REVENUE ----
  router.get('/transactions', async (_req, res, next) => {
    try {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const [items, activePaidPasses] = await Promise.all([
        prisma.transaction.findMany({
          orderBy: { createdAt: 'desc' },
        }),
        prisma.user.count({
          where: {
            plan: { in: ['seeker_pass', 'recruiter_pass'] },
            planExpiresAt: { gt: new Date() },
          },
        }),
      ]);

      const monthlyRevenuePaise = items
        .filter(
          (t) =>
            t.status === 'Paid' &&
            (!t.createdAt || t.createdAt >= thirtyDaysAgo)
        )
        .reduce((sum, t) => sum + (t.amountPaise ?? 0), 0);

      res.json({
        items,
        monthlyRevenuePaise,
        activePaidPasses,
      });
    } catch (err) {
      next(err);
    }
  });

  // ---- RECRUITER APPROVALS & SENT EMAIL LOGS ----
  router.get('/recruiter-approvals', async (_req, res, next) => {
    try {
      const recruiters = await prisma.user.findMany({
        where: { role: 'recruiter' },
        orderBy: [{ requestedAt: 'desc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          name: true,
          email: true,
          companyName: true,
          companyWebsite: true,
          city: true,
          state: true,
          emailVerified: true,
          verified: true,
          status: true,
          approvalStatus: true,
          rejectionReason: true,
          requestedAt: true,
          approvedAt: true,
          joinedAt: true,
          createdAt: true,
          profile: {
            select: {
              headline: true,
              bio: true,
              location: true,
              phone: true,
              currentRole: true,
              currentCompany: true,
              companyLegalName: true,
              companyLogoUrl: true,
              companyIndustry: true,
              companySize: true,
              companyType: true,
              companyAddress: true,
              companyState: true,
              companyPinCode: true,
              companyAbout: true,
              summary: true,
              preferredLocations: true,
              preferredRole: true,
              skills: true,
              experience: true,
              education: true,
              resumeName: true,
              resumeUrl: true,
              githubUrl: true,
              linkedinUrl: true,
              portfolioUrl: true,
            },
          },
          _count: { select: { resumes: true } },
        },
      });

      const items = recruiters.map(({ profile, _count, ...u }) => ({
        ...u,
        profileCompletion: getProfileCompletionPercent(
          u.name,
          profile,
          _count.resumes > 0 || Boolean(profile?.resumeUrl),
          {
            role: 'recruiter',
            companyName: u.companyName,
            companyWebsite: u.companyWebsite,
            city: u.city,
            state: u.state,
          }
        ),
        requestedAt: u.requestedAt ? u.requestedAt.toISOString() : null,
        approvedAt: u.approvedAt ? u.approvedAt.toISOString() : null,
        createdAt: u.createdAt.toISOString(),
      }));

      const pendingCount = items.filter(
        (u) => u.approvalStatus === 'pending_approval'
      ).length;

      res.json({ items, pendingCount });
    } catch (err) {
      next(err);
    }
  });

  // Admin <-> Recruiter verification chat (shared across admins/employees)
  router.get('/recruiter-approvals/:id/messages', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const recruiter = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          companyName: true,
          approvalStatus: true,
        },
      });
      if (!recruiter || recruiter.role !== 'recruiter') {
        throw new AppError(404, 'RECRUITER_NOT_FOUND', 'Recruiter not found');
      }

      const [messages] = await Promise.all([
        prisma.message.findMany({
          where: {
            OR: [
              {
                recipientId: recruiter.id,
                sender: { role: { in: ['admin', 'employee'] } },
              },
              {
                senderId: recruiter.id,
                recipient: { role: { in: ['admin', 'employee'] } },
              },
            ],
          },
          orderBy: { createdAt: 'asc' },
          take: 200,
          select: {
            id: true,
            senderId: true,
            recipientId: true,
            body: true,
            readAt: true,
            createdAt: true,
            sender: {
              select: { id: true, name: true, role: true, avatarUrl: true },
            },
          },
        }),
        prisma.message.updateMany({
          where: {
            senderId: recruiter.id,
            recipient: { role: { in: ['admin', 'employee'] } },
            readAt: null,
          },
          data: { readAt: new Date() },
        }),
      ]);

      res.json({
        recruiter,
        messages: messages.map((m) => ({
          id: m.id,
          senderId: m.senderId,
          recipientId: m.recipientId,
          body: m.body,
          readAt: m.readAt ? m.readAt.toISOString() : null,
          createdAt: m.createdAt.toISOString(),
          sender: m.sender,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/recruiter-approvals/:id/messages', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const parsed = adminChatMessageSchema.parse(req.body);

      const recruiter = await prisma.user.findUnique({
        where: { id },
        select: { id: true, name: true, email: true, companyName: true, role: true },
      });
      if (!recruiter || recruiter.role !== 'recruiter') {
        throw new AppError(404, 'RECRUITER_NOT_FOUND', 'Recruiter not found');
      }

      const created = await prisma.message.create({
        data: {
          senderId: req.user!.id,
          recipientId: recruiter.id,
          body: parsed.body,
        },
        select: {
          id: true,
          senderId: true,
          recipientId: true,
          body: true,
          readAt: true,
          createdAt: true,
          sender: {
            select: { id: true, name: true, role: true, avatarUrl: true },
          },
        },
      });

      // Deliver admin verification message directly to the recruiter's email
      const safeName = recruiter.name.replace(/[<>&"]/g, '');
      const safeBodyHtml = parsed.body
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>');
      const subject = `Message from MileHunt Admin Team${recruiter.companyName ? ` — ${recruiter.companyName}` : ''}`;
      let emailSent = false;
      try {
        await sendEmail({
          to: recruiter.email,
          subject,
          template: 'admin_recruiter_message',
          text: `Hi ${recruiter.name},\n\nYou have a new verification message from the MileHunt Admin team:\n\n${parsed.body}\n\nPlease reply directly to this email if any additional details are requested.\n\n— MileHunt Team`,
          html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #E2E8F0;border-radius:12px;">
            <h2 style="margin:0 0 12px;color:#0E2239;">Mile<span style="color:#F25C19;">Hunt</span> Admin Verification</h2>
            <p style="margin:0 0 12px;color:#334155;">Hi ${safeName},</p>
            <p style="margin:0 0 12px;color:#334155;">The MileHunt Admin team sent you a message regarding your recruiter account verification:</p>
            <div style="background:#F8FAFC;border-left:4px solid #F25C19;padding:14px 16px;border-radius:8px;color:#0E2239;font-size:14px;line-height:1.6;">${safeBodyHtml}</div>
            <p style="margin:16px 0 0;font-size:12px;color:#64748B;">Please reply directly to this email if you need to share any verification documents or details.</p>
          </div>`,
        });
        emailSent = true;
      } catch (emailErr) {
        console.error('Failed to email recruiter verification message:', emailErr);
      }

      res.status(201).json({
        emailSent,
        message: {
          id: created.id,
          senderId: created.senderId,
          recipientId: created.recipientId,
          body: created.body,
          readAt: created.readAt ? created.readAt.toISOString() : null,
          createdAt: created.createdAt.toISOString(),
          sender: created.sender,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/recruiter-approvals/:id/approve', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const existing = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          companyName: true,
          emailVerified: true,
          status: true,
        },
      });

      if (!existing || existing.role !== 'recruiter') {
        throw new AppError(404, 'RECRUITER_NOT_FOUND', 'Recruiter not found');
      }

      if (existing.status === 'Suspended') {
        throw new AppError(
          400,
          'ACCOUNT_SUSPENDED',
          'Unsuspend this recruiter before approving.'
        );
      }

      const now = new Date();
      const updated = await prisma.user.update({
        where: { id },
        data: {
          approvalStatus: 'approved',
          verified: true,
          emailVerified: true,
          approvedAt: now,
          rejectionReason: '',
        },
        select: {
          id: true,
          name: true,
          email: true,
          companyName: true,
          companyWebsite: true,
          emailVerified: true,
          verified: true,
          status: true,
          approvalStatus: true,
          rejectionReason: true,
          requestedAt: true,
          approvedAt: true,
          joinedAt: true,
          createdAt: true,
        },
      });

      await logAdminAction(
        req.user!,
        'RECRUITER_APPROVE',
        'User',
        id,
        `Approved recruiter ${existing.name} (${existing.companyName || existing.email})`
      );

      const env = getEnv();
      const loginUrl = `${env.FRONTEND_ORIGIN.replace(/\/+$/, '')}/login`;
      const mail = buildRecruiterApprovedEmail({
        name: existing.name,
        companyName: existing.companyName,
        loginUrl,
      });

      let emailSent = true;
      let emailError = '';
      try {
        await sendEmail({
          to: existing.email,
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
          template: mail.template,
        });
      } catch (err) {
        emailSent = false;
        emailError = err instanceof Error ? err.message : 'Email send failed';
        console.error('Failed to send recruiter approval email:', err);
      }

      res.json({
        recruiter: {
          ...updated,
          requestedAt: updated.requestedAt
            ? updated.requestedAt.toISOString()
            : null,
          approvedAt: updated.approvedAt
            ? updated.approvedAt.toISOString()
            : null,
          createdAt: updated.createdAt.toISOString(),
        },
        emailSent,
        emailError,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/recruiter-approvals/:id/reject', async (req, res, next) => {
    try {
      const { id } = stringIdParamSchema.parse(req.params);
      const { reason } = rejectRecruiterSchema.parse(req.body ?? {});

      const existing = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          companyName: true,
        },
      });

      if (!existing || existing.role !== 'recruiter') {
        throw new AppError(404, 'RECRUITER_NOT_FOUND', 'Recruiter not found');
      }

      const updated = await prisma.user.update({
        where: { id },
        data: {
          approvalStatus: 'rejected',
          verified: false,
          rejectionReason: reason,
          approvedAt: null,
          tokenVersion: { increment: 1 },
        },
        select: {
          id: true,
          name: true,
          email: true,
          companyName: true,
          companyWebsite: true,
          emailVerified: true,
          verified: true,
          status: true,
          approvalStatus: true,
          rejectionReason: true,
          requestedAt: true,
          approvedAt: true,
          joinedAt: true,
          createdAt: true,
        },
      });

      await logAdminAction(
        req.user!,
        'RECRUITER_REJECT',
        'User',
        id,
        `Rejected recruiter ${existing.name}${reason ? ` — Reason: ${reason}` : ''}`
      );

      const mail = buildRecruiterRejectedEmail({
        name: existing.name,
        companyName: existing.companyName,
        reason,
      });

      let emailSent = true;
      let emailError = '';
      try {
        await sendEmail({
          to: existing.email,
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
          template: mail.template,
        });
      } catch (err) {
        emailSent = false;
        emailError = err instanceof Error ? err.message : 'Email send failed';
        console.error('Failed to send recruiter rejection email:', err);
      }

      res.json({
        recruiter: {
          ...updated,
          requestedAt: updated.requestedAt
            ? updated.requestedAt.toISOString()
            : null,
          approvedAt: updated.approvedAt
            ? updated.approvedAt.toISOString()
            : null,
          createdAt: updated.createdAt.toISOString(),
        },
        emailSent,
        emailError,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/email-logs', async (_req, res, next) => {
    try {
      const items = await prisma.emailLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      res.json({
        items: items.map((e) => ({
          ...e,
          createdAt: e.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  // ---- ADMIN ACTION AUDIT LOGS ----
  router.get('/audit-logs', async (_req, res, next) => {
    try {
      const items = await prisma.adminAuditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
