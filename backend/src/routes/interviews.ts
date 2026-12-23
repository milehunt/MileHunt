import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const paramsSchema = z.object({ applicationId: z.string().trim().min(1).max(120) });
const eventSchema = z.object({
  kind: z.enum(['joined', 'offer', 'answer', 'ice', 'chat', 'fullscreen', 'share_permission']),
  payload: z.string().max(50_000),
});

export function createInterviewsRouter() {
  const router = Router();
  router.use(requireAuth);

  async function getParticipantApplication(applicationId: string, userId: string, role: string) {
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: { select: { recruiterId: true, title: true } },
        user: { select: { id: true, name: true } },
      },
    });
    if (!application || (application.userId !== userId && !(role === 'recruiter' && application.job.recruiterId === userId))) {
      throw new AppError(404, 'INTERVIEW_NOT_FOUND', 'Interview not found');
    }
    if (!application.interviewAt || application.status !== 'Interview Scheduled') {
      throw new AppError(409, 'INTERVIEW_NOT_SCHEDULED', 'This interview is not scheduled');
    }
    return application;
  }

  router.get('/:applicationId', async (req, res, next) => {
    try {
      const { applicationId } = paramsSchema.parse(req.params);
      const application = await getParticipantApplication(applicationId, req.user!.id, req.user!.role);
      const recruiterId = application.job.recruiterId;
      if (!recruiterId) throw new AppError(404, 'INTERVIEW_NOT_FOUND', 'Interview host not found');
      const recruiter = await prisma.user.findUnique({ where: { id: recruiterId }, select: { id: true, name: true } });
      const peer = req.user!.id === application.userId
        ? { id: recruiterId, name: recruiter?.name ?? 'Recruiter', role: 'recruiter' }
        : { id: application.user.id, name: application.user.name, role: 'seeker' };
      res.json({
        interview: {
          applicationId: application.id,
          jobTitle: application.job.title,
          scheduledAt: application.interviewAt,
          note: application.interviewNote,
          peer,
          isRecruiter: req.user!.id === recruiterId,
        },
      });
    } catch (error) { next(error); }
  });

  router.get('/:applicationId/events', async (req, res, next) => {
    try {
      const { applicationId } = paramsSchema.parse(req.params);
      await getParticipantApplication(applicationId, req.user!.id, req.user!.role);
      const after = z.coerce.number().int().nonnegative().default(0).parse(req.query.after);
      const items = await prisma.interviewEvent.findMany({
        where: { applicationId, id: { gt: after } },
        orderBy: { id: 'asc' },
        take: 100,
        select: { id: true, senderId: true, kind: true, payload: true, createdAt: true },
      });
      res.json({ items });
    } catch (error) { next(error); }
  });

  router.post('/:applicationId/events', async (req, res, next) => {
    try {
      const { applicationId } = paramsSchema.parse(req.params);
      const application = await getParticipantApplication(applicationId, req.user!.id, req.user!.role);
      const event = eventSchema.parse(req.body);
      if (event.kind === 'chat') {
        const text = z.string().trim().min(1).max(2000).parse(event.payload);
        event.payload = text;
      }
      if (event.kind === 'fullscreen' && req.user!.role !== 'seeker') {
        throw new AppError(403, 'FORBIDDEN', 'Only the candidate can report fullscreen status');
      }
      if (event.kind === 'share_permission' && (req.user!.role !== 'recruiter' || application.job.recruiterId !== req.user!.id)) {
        throw new AppError(403, 'FORBIDDEN', 'Only the job recruiter can control candidate screen sharing');
      }
      const created = await prisma.interviewEvent.create({
        data: { applicationId, senderId: req.user!.id, kind: event.kind, payload: event.payload },
        select: { id: true, senderId: true, kind: true, payload: true, createdAt: true },
      });
      res.status(201).json({ event: created });
    } catch (error) { next(error); }
  });

  return router;
}
