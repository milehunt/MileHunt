import type { Prisma } from '@prisma/client';
import multer from 'multer';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  formatSalaryRange,
  makeMonogram,
  serializeJob,
  workModeFromApi,
  workModeToApi,
} from '../lib/serializers.js';
import {
  hasRecommendationProfile,
  scoreJobMatch,
} from '../lib/jobMatcher.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { detectImageType } from '../lib/fileValidation.js';

const companyLogoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

const jobIdParamSchema = z.object({
  id: z.coerce
    .number()
    .int()
    .positive('Job ID must be a positive integer')
    .max(2_147_483_647, 'Invalid job ID'),
});

const listJobsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  location: z.string().trim().max(100).optional(),
  workMode: z.enum(['Remote', 'Hybrid', 'On-site']).optional(),
  category: z.string().trim().max(80).optional(),
  fresher: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  sort: z.enum(['newest', 'salary-desc', 'match-desc']).default('newest'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const skillsInputSchema = z
  .union([
    z.array(z.string().trim().min(1).max(40)).max(20),
    z.string().trim().max(500),
  ])
  .transform((val) => {
    const raw = Array.isArray(val) ? val : val.split(',');
    return raw
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
  })
  .refine((arr) => arr.every((s) => s.length <= 40), {
    message: 'Each skill must be at most 40 characters',
  });

const createJobSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    company: z.string().trim().min(2, 'Company is required').max(120),
    companyLogoUrl: z.string().trim().max(1000).optional().default(''),
    location: z.string().trim().min(2, 'Location is required').max(120),
    workMode: z.enum(['Remote', 'Hybrid', 'On-site']),
    salaryNegotiable: z.boolean().default(false),
    minSalary: z.coerce.number().positive('minSalary must be positive').max(500),
    maxSalary: z.coerce.number().positive('maxSalary must be positive').max(500),
    experience: z.string().trim().min(1).max(40).default('1–3 yrs'),
    category: z.string().trim().max(80).optional(),
    skills: skillsInputSchema.default([]),
    hiringGroup: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .default('Recruiter Direct Post'),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(4000),
  })
  .refine((data) => data.maxSalary >= data.minSalary, {
    message: 'maxSalary must be greater than or equal to minSalary',
    path: ['maxSalary'],
  });

const updateJobSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  company: z.string().trim().min(2).max(120).optional(),
  companyLogoUrl: z.string().trim().max(1000).nullable().optional(),
  location: z.string().trim().min(2).max(120).optional(),
  workMode: z.enum(['Remote', 'Hybrid', 'On-site']).optional(),
  salaryNegotiable: z.boolean().optional(),
  minSalary: z.coerce.number().positive().max(500).optional(),
  maxSalary: z.coerce.number().positive().max(500).optional(),
  experience: z.string().trim().min(1).max(40).optional(),
  category: z.string().trim().max(80).nullable().optional(),
  skills: skillsInputSchema.optional(),
  hiringGroup: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().min(10).max(4000).optional(),
});

export function createJobsRouter() {
  const router = Router();

  router.post('/company-logo', requireAuth, companyLogoUpload.single('logo'), async (req, res, next) => {
    try {
      if (req.user!.role !== 'recruiter' && req.user!.role !== 'admin') {
        throw new AppError(403, 'FORBIDDEN', 'Only recruiters and admins can upload company logos');
      }
      if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'Choose a company logo image');
      const detected = detectImageType(req.file.buffer);
      if (!detected) throw new AppError(400, 'INVALID_FILE_TYPE', 'Only valid JPEG, PNG, or WebP images are allowed');
      const logo = await prisma.companyLogo.create({ data: { mimeType: detected.mime, data: new Uint8Array(req.file.buffer) } });
      res.status(201).json({ url: `/api/jobs/company-logo/${logo.id}` });
    } catch (err) {
      next(err);
    }
  });

  router.get('/company-logo/:id', async (req, res, next) => {
    try {
      const id = z.string().uuid().parse(req.params.id);
      const logo = await prisma.companyLogo.findUnique({ where: { id } });
      if (!logo) throw new AppError(404, 'LOGO_NOT_FOUND', 'Company logo not found');
      res.setHeader('Content-Type', logo.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.send(Buffer.from(logo.data));
    } catch (err) {
      next(err);
    }
  });

  // Public list: only Live jobs, with search, filter, sort, pagination
  router.get('/', async (req, res, next) => {
    try {
      const query = listJobsQuerySchema.parse(req.query);

      const where: Prisma.JobWhereInput = {
        moderationStatus: 'Live',
      };

      const andConditions: Prisma.JobWhereInput[] = [];

      if (query.q) {
        const lower = query.q.toLowerCase();
        const titleCase = lower.replace(/\b\w/g, (c) => c.toUpperCase());
        const skillVariants = Array.from(
          new Set([query.q, lower, query.q.toUpperCase(), titleCase])
        );
        andConditions.push({
          OR: [
            { title: { contains: query.q, mode: 'insensitive' } },
            { company: { contains: query.q, mode: 'insensitive' } },
            { description: { contains: query.q, mode: 'insensitive' } },
            { skills: { hasSome: skillVariants } },
          ],
        });
      }

      if (query.location) {
        andConditions.push({
          OR: [
            { location: { contains: query.location, mode: 'insensitive' } },
            ...(query.location.toLowerCase().includes('remote')
              ? [{ workMode: 'Remote' as const }]
              : []),
          ],
        });
      }

      if (query.workMode) {
        where.workMode = workModeFromApi(query.workMode);
      }

      if (query.category) {
        where.category = { equals: query.category, mode: 'insensitive' };
      }

      if (query.fresher) {
        andConditions.push({
          OR: [
            { experience: { contains: '0–1', mode: 'insensitive' } },
            { experience: { contains: '0-1', mode: 'insensitive' } },
            { experience: { contains: '0–2', mode: 'insensitive' } },
            { experience: { contains: '0-2', mode: 'insensitive' } },
            { experience: { contains: 'fresher', mode: 'insensitive' } },
            { experience: { contains: 'entry', mode: 'insensitive' } },
          ],
        });
      }

      if (andConditions.length > 0) {
        where.AND = andConditions;
      }

      let orderBy: Prisma.JobOrderByWithRelationInput[];
      if (query.sort === 'salary-desc') {
        orderBy = [{ maxSalary: 'desc' }, { createdAt: 'desc' }];
      } else if (query.sort === 'match-desc') {
        orderBy = [{ match: 'desc' }, { createdAt: 'desc' }];
      } else {
        orderBy = [{ featured: 'desc' }, { createdAt: 'desc' }];
      }

      const skip = (query.page - 1) * query.limit;
      const [jobs, total] = await Promise.all([
        prisma.job.findMany({
          where,
          orderBy,
          skip,
          take: query.limit,
        }),
        prisma.job.count({ where }),
      ]);

      res.json({
        items: jobs.map((j) => serializeJob(j)),
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.limit)),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/recommended', requireAuth, requireRole('seeker'), async (req, res, next) => {
    try {
      const query = listJobsQuerySchema.parse(req.query);
      const userId = req.user!.id;
      const [user, profile, applications, liveJobs] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, city: true },
        }),
        prisma.userProfile.findUnique({
          where: { userId },
          select: {
            headline: true,
            currentRole: true,
            preferredRole: true,
            bio: true,
            summary: true,
            skills: true,
            totalExperience: true,
            location: true,
            preferredLocations: true,
            jobType: true,
            employmentType: true,
          },
        }),
        prisma.application.findMany({
          where: { userId },
          select: { jobId: true },
        }),
        prisma.job.findMany({
          where: { moderationStatus: 'Live' },
        }),
      ]);

      const matcherProfile = {
        ...profile,
        city: user?.city ?? '',
      };
      const personalized = hasRecommendationProfile(matcherProfile);
      const appliedJobIds = new Set(applications.map((application) => application.jobId));
      const availableJobs = liveJobs
        .filter((job) => !appliedJobIds.has(job.id))
        .filter((job) => {
          if (query.q) {
            const searchable = [
              job.title,
              job.company,
              job.description,
              ...job.skills,
            ]
              .join(' ')
              .toLowerCase();
            if (!searchable.includes(query.q.toLowerCase())) return false;
          }
          if (
            query.location &&
            !job.location.toLowerCase().includes(query.location.toLowerCase()) &&
            !(query.location.toLowerCase().includes('remote') &&
              workModeToApi(job.workMode) === 'Remote')
          ) {
            return false;
          }
          if (query.workMode && workModeToApi(job.workMode) !== query.workMode) {
            return false;
          }
          if (
            query.category &&
            job.category?.toLowerCase() !== query.category.toLowerCase()
          ) {
            return false;
          }
          if (
            query.fresher &&
            !/0[–-]1|0[–-]2|fresher|entry/i.test(job.experience)
          ) {
            return false;
          }
          return true;
        });

      const scored = availableJobs.map((job) => ({
        job,
        match: scoreJobMatch(matcherProfile, {
          title: job.title,
          category: job.category,
          description: job.description,
          skills: job.skills,
          experience: job.experience,
          location: job.location,
          workMode: workModeToApi(job.workMode),
        }),
      }));
      const newestFirst = (
        a: (typeof scored)[number],
        b: (typeof scored)[number]
      ) => b.job.createdAt.getTime() - a.job.createdAt.getTime();
      const matchingJobs = scored
        .filter((item) => item.match.isRelevant)
        .sort(
          (a, b) =>
            b.match.score - a.match.score || newestFirst(a, b)
        );
      const recentJobs = [...scored].sort(newestFirst);
      const selectedJobs = !personalized
        ? recentJobs
        : matchingJobs.length >= 6
          ? matchingJobs
          : [
              ...matchingJobs,
              ...recentJobs
                .filter((item) => !item.match.isRelevant)
                .slice(0, Math.max(0, 6 - matchingJobs.length)),
            ];
      const skip = (query.page - 1) * query.limit;
      const items = selectedJobs.slice(skip, skip + query.limit).map((item) => ({
        ...serializeJob(item.job),
        ...(personalized
          ? {
              matchScore: item.match.score,
              matchedSkills: item.match.isRelevant ? item.match.matchedSkills : [],
              isRecommended: item.match.isRelevant,
            }
          : {}),
      }));

      res.json({
        items,
        personalized,
        pagination: {
          page: query.page,
          limit: query.limit,
          total: selectedJobs.length,
          totalPages: Math.max(1, Math.ceil(selectedJobs.length / query.limit)),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Public detail for Live jobs; owning recruiter or admin can inspect non-Live
  router.get('/:id', optionalAuth, async (req, res, next) => {
    try {
      const { id } = jobIdParamSchema.parse(req.params);
      const job = await prisma.job.findUnique({ where: { id } });

      if (!job) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
      }

      if (job.moderationStatus !== 'Live') {
        const isOwner =
          Boolean(req.user) &&
          req.user!.role === 'recruiter' &&
          job.recruiterId === req.user!.id;
        const isAdmin = req.user?.role === 'admin';
        if (!isOwner && !isAdmin) {
          throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
        }
      }

      res.json({ job: serializeJob(job) });
    } catch (err) {
      next(err);
    }
  });

  // Recruiter only: post a new job (recruiterId strictly from session)
  router.post(
    '/',
    requireAuth,
    requireRole('recruiter'),
    async (req, res, next) => {
      try {
        const data = createJobSchema.parse(req.body);
        const settings = await prisma.platformSetting.findUnique({
          where: { id: 1 },
          select: { autoApproveJobs: true },
        });

        const autoApprove = settings?.autoApproveJobs ?? true;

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
            match: 95,
            category: data.category || null,
            skills: data.skills,
            postedAgo: 'Just now',
            hiringGroup: data.hiringGroup,
            description: data.description,
            moderationStatus: autoApprove ? 'Live' : 'Pending',
            featured: false,
            recruiterId: req.user!.id,
          },
        });

        res.status(201).json({ job: serializeJob(job) });
      } catch (err) {
        next(err);
      }
    }
  );

  // The posting recruiter or an admin can edit a job
  router.patch(
    '/:id',
    requireAuth,
    async (req, res, next) => {
      try {
        if (req.user!.role !== 'recruiter' && req.user!.role !== 'admin') {
          throw new AppError(403, 'FORBIDDEN', 'Only the posting recruiter or an admin can edit jobs');
        }
        const { id } = jobIdParamSchema.parse(req.params);
        const data = updateJobSchema.parse(req.body);

        const existing = await prisma.job.findUnique({ where: { id } });
        if (!existing) {
          throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
        }
        if (req.user!.role !== 'admin' && existing.recruiterId !== req.user!.id) {
          throw new AppError(
            403,
            'FORBIDDEN',
            'You can only edit jobs you posted'
          );
        }

        const nextMin = data.minSalary ?? existing.minSalary;
        const nextMax = data.maxSalary ?? existing.maxSalary;
        if (nextMax < nextMin) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'maxSalary must be greater than or equal to minSalary'
          );
        }

        const contentChanged =
          data.title !== undefined ||
          data.company !== undefined ||
          data.location !== undefined ||
          data.workMode !== undefined ||
          data.salaryNegotiable !== undefined ||
          data.minSalary !== undefined ||
          data.maxSalary !== undefined ||
          data.experience !== undefined ||
          data.category !== undefined ||
          data.skills !== undefined ||
          data.hiringGroup !== undefined ||
          data.description !== undefined;
        let nextModerationStatus = existing.moderationStatus;
        if (req.user!.role !== 'admin' && contentChanged && existing.moderationStatus === 'Live') {
          const settings = await prisma.platformSetting.findUnique({
            where: { id: 1 },
            select: { autoApproveJobs: true },
          });
          if (settings && !settings.autoApproveJobs) {
            nextModerationStatus = 'Pending';
          }
        }

        const nextCompany = data.company ?? existing.company;
        const updated = await prisma.job.update({
          where: { id },
          data: {
            ...(data.title !== undefined ? { title: data.title } : {}),
            ...(data.company !== undefined
              ? { company: nextCompany, monogram: makeMonogram(nextCompany) }
              : {}),
            ...(data.companyLogoUrl !== undefined
              ? { companyLogoUrl: data.companyLogoUrl || null }
              : {}),
            ...(data.location !== undefined ? { location: data.location } : {}),
            ...(data.workMode !== undefined
              ? { workMode: workModeFromApi(data.workMode) }
              : {}),
            ...(data.minSalary !== undefined || data.maxSalary !== undefined
              ? {
                  minSalary: nextMin,
                  maxSalary: nextMax,
                  salary: (data.salaryNegotiable ?? existing.salaryNegotiable)
                    ? 'Salary as per market standards & talent'
                    : formatSalaryRange(nextMin, nextMax),
                }
              : {}),
            ...(data.salaryNegotiable !== undefined
              ? {
                  salaryNegotiable: data.salaryNegotiable,
                  salary: data.salaryNegotiable
                    ? 'Salary as per market standards & talent'
                    : formatSalaryRange(nextMin, nextMax),
                }
              : {}),
            ...(data.experience !== undefined
              ? { experience: data.experience }
              : {}),
            ...(data.category !== undefined
              ? { category: data.category || null }
              : {}),
            ...(data.skills !== undefined ? { skills: data.skills } : {}),
            ...(data.hiringGroup !== undefined
              ? { hiringGroup: data.hiringGroup }
              : {}),
            ...(data.description !== undefined
              ? { description: data.description }
              : {}),
            ...(nextModerationStatus !== existing.moderationStatus
              ? { moderationStatus: nextModerationStatus }
              : {}),
          },
        });

        res.json({ job: serializeJob(updated) });
      } catch (err) {
        next(err);
      }
    }
  );

  // Recruiter owner only: close a job (sets moderationStatus to Paused)
  router.post(
    '/:id/close',
    requireAuth,
    requireRole('recruiter'),
    async (req, res, next) => {
      try {
        const { id } = jobIdParamSchema.parse(req.params);
        const existing = await prisma.job.findUnique({ where: { id } });
        if (!existing) {
          throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
        }
        if (existing.recruiterId !== req.user!.id) {
          throw new AppError(
            403,
            'FORBIDDEN',
            'You can only close jobs you posted'
          );
        }

        if (existing.moderationStatus === 'Rejected') {
          throw new AppError(
            400,
            'JOB_REJECTED',
            'Rejected jobs cannot be closed by the recruiter'
          );
        }

        const closed = await prisma.job.update({
          where: { id },
          data: { moderationStatus: 'Paused' },
        });

        res.json({ job: serializeJob(closed) });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
