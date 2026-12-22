import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { serializeJob } from '../lib/serializers.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const jobIdParamSchema = z.object({
  jobId: z.coerce
    .number()
    .int()
    .positive('Job ID must be a positive integer')
    .max(2_147_483_647, 'Invalid job ID'),
});

export function createSavedJobsRouter() {
  const router = Router();

  router.use(requireAuth, requireRole('seeker'));

  router.get('/', async (req, res, next) => {
    try {
      const rows = await prisma.savedJob.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: 'desc' },
        include: { job: true },
      });

      const items = rows.map((row) => ({
        jobId: row.jobId,
        createdAt: row.createdAt,
        job: serializeJob(row.job),
      }));

      res.json({
        items,
        savedJobIds: rows.map((row) => row.jobId),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:jobId', async (req, res, next) => {
    try {
      const { jobId } = jobIdParamSchema.parse(req.params);
      const job = await prisma.job.findUnique({
        where: { id: jobId },
        select: {
          id: true,
          moderationStatus: true,
          recruiter: { select: { status: true } },
        },
      });

      if (!job) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
      }
      if (
        job.moderationStatus !== 'Live' ||
        job.recruiter?.status === 'Suspended'
      ) {
        throw new AppError(
          400,
          'JOB_NOT_LIVE',
          'Cannot save a job that is not live'
        );
      }

      try {
        await prisma.savedJob.upsert({
          where: {
            userId_jobId: {
              userId: req.user!.id,
              jobId,
            },
          },
          update: {},
          create: {
            userId: req.user!.id,
            jobId,
          },
        });
      } catch (err: unknown) {
        const code =
          err && typeof err === 'object' && 'code' in err
            ? (err as { code?: string }).code
            : undefined;
        if (code === 'P2003') {
          throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
        }
        if (code !== 'P2002') throw err;
      }

      res.status(201).json({ saved: true, jobId });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:jobId', async (req, res, next) => {
    try {
      const { jobId } = jobIdParamSchema.parse(req.params);
      await prisma.savedJob.deleteMany({
        where: {
          userId: req.user!.id,
          jobId,
        },
      });

      res.json({ saved: false, jobId });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
