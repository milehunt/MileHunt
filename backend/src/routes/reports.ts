import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { formatDisplayDate } from '../lib/serializers.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const createJobReportSchema = z.object({
  jobId: z.coerce
    .number()
    .int()
    .positive('Job ID must be a positive integer')
    .max(2_147_483_647, 'Invalid job ID'),
  reason: z
    .string()
    .trim()
    .min(5, 'Reason must be at least 5 characters')
    .max(500, 'Reason must be at most 500 characters'),
});

export function createReportsRouter() {
  const router = Router();
  const reportLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many reports submitted. Please try again later.',
        },
      });
    },
  });

  // Any logged-in user can report a Live job (reportedBy strictly from session)
  router.post('/', requireAuth, reportLimiter, async (req, res, next) => {
    try {
      const data = createJobReportSchema.parse(req.body);
      const job = await prisma.job.findUnique({
        where: { id: data.jobId },
        select: { id: true, title: true, company: true, moderationStatus: true },
      });

      if (!job || job.moderationStatus !== 'Live') {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
      }

      const report = await prisma.report.create({
        data: {
          id: `rep-${crypto.randomUUID()}`,
          targetType: 'Job',
          targetTitle: `${job.title} (${job.company})`,
          reason: data.reason,
          reportedBy: req.user!.name,
          reporterId: req.user!.id,
          createdAt: formatDisplayDate(),
          status: 'Open',
        },
      });

      res.status(201).json({ report });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createPublicConfigRouter() {
  const router = Router();

  // Read-only active ad banners and public announcement/maintenance banner
  router.get('/', async (_req, res, next) => {
    try {
      const [ads, settings] = await Promise.all([
        prisma.adBanner.findMany({
          where: { active: true },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            subtitle: true,
            imageUrl: true,
            linkUrl: true,
            active: true,
          },
        }),
        prisma.platformSetting.findUnique({
          where: { id: 1 },
          select: {
            maintenanceMode: true,
            announcementBanner: true,
          },
        }),
      ]);

      res.json({
        adBanners: ads,
        platformSettings: {
          maintenanceMode: settings?.maintenanceMode ?? false,
          announcementBanner: settings?.announcementBanner ?? '',
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
