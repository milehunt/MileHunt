import { Router } from 'express';
import { z } from 'zod';
import { hasActivePaidPlan } from '../lib/plans.js';
import { prisma } from '../lib/prisma.js';
import { formatDisplayDate, serializeJob } from '../lib/serializers.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const jobIdParamSchema = z.object({
  jobId: z.coerce
    .number()
    .int()
    .positive('Job ID must be a positive integer')
    .max(2_147_483_647, 'Invalid job ID'),
});

export function createApplicationsRouter() {
  const router = Router();

  router.use(requireAuth, requireRole('seeker'));

  router.get('/', async (req, res, next) => {
    try {
      const rows = await prisma.application.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: 'desc' },
        include: { job: true },
      });

      res.json({
        items: rows.map((row) => ({
          id: row.id,
          jobId: row.jobId,
          status: row.status,
          stepIndex: row.stepIndex,
          appliedDate: row.appliedDate,
          note: row.note,
          job: serializeJob(row.job),
        })),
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
          hiringGroup: true,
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
          'Cannot apply to a job that is not live'
        );
      }

      const existing = await prisma.application.findUnique({
        where: {
          userId_jobId: {
            userId: req.user!.id,
            jobId,
          },
        },
        select: { id: true },
      });

      if (existing) {
        throw new AppError(
          409,
          'ALREADY_APPLIED',
          'You have already applied to this job'
        );
      }

      const seekerRecord = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { plan: true, planExpiresAt: true },
      });
      const isPrioritySeeker =
        seekerRecord?.plan === 'seeker_pass' &&
        hasActivePaidPlan(seekerRecord.plan, seekerRecord.planExpiresAt);

      let created;
      try {
        created = await prisma.application.create({
          data: {
            userId: req.user!.id,
            jobId,
            status: 'Applied',
            stepIndex: 0,
            appliedDate: formatDisplayDate(),
            note: isPrioritySeeker
              ? `[Priority Seeker] Application sent to ${job.hiringGroup}`
              : `Application sent to ${job.hiringGroup}`,
          },
        });
      } catch (err: unknown) {
        const code =
          err && typeof err === 'object' && 'code' in err
            ? (err as { code?: string }).code
            : undefined;
        if (code === 'P2002') {
          throw new AppError(
            409,
            'ALREADY_APPLIED',
            'You have already applied to this job'
          );
        }
        if (code === 'P2003') {
          throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
        }
        throw err;
      }

      res.status(201).json({
        application: {
          id: created.id,
          jobId: created.jobId,
          status: created.status,
          stepIndex: created.stepIndex,
          appliedDate: created.appliedDate,
          note: created.note,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:jobId', async (req, res, next) => {
    try {
      const { jobId } = jobIdParamSchema.parse(req.params);
      const existing = await prisma.application.findUnique({
        where: {
          userId_jobId: {
            userId: req.user!.id,
            jobId,
          },
        },
        select: { id: true },
      });

      if (!existing) {
        throw new AppError(
          404,
          'APPLICATION_NOT_FOUND',
          'Application not found'
        );
      }

      await prisma.application.delete({
        where: { id: existing.id },
      });

      res.json({ withdrawn: true, jobId });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
