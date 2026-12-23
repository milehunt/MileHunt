import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { sendEmail } from '../lib/email.js';
import { getEnv } from '../lib/env.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const paramsSchema = z.object({ applicationId: z.string().trim().min(1).max(120) });
const eventSchema = z.object({
  sessionId: z.string().trim().min(1).max(120),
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
      const application = await getParticipantApplication(applicationId, req.user!.id, req.user!.role);
      const sessionId = z.string().trim().min(1).max(120).parse(req.query.sessionId);
      if (application.interviewSessionId !== sessionId) {
        throw new AppError(409, 'INTERVIEW_SESSION_CHANGED', 'The interview session has changed. Rejoin the room.');
      }
      const after = z.coerce.number().int().nonnegative().default(0).parse(req.query.after);
      const items = await prisma.interviewEvent.findMany({
        where: { applicationId, sessionId, id: { gt: after } },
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
      if (application.interviewSessionId !== event.sessionId) {
        throw new AppError(409, 'INTERVIEW_SESSION_CHANGED', 'The interview session has changed. Rejoin the room.');
      }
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
        data: { applicationId, sessionId: application.interviewSessionId, senderId: req.user!.id, kind: event.kind, payload: event.payload },
        select: { id: true, senderId: true, kind: true, payload: true, createdAt: true },
      });

      const recruiterId = application.job.recruiterId;
      if (recruiterId && req.user!.role === 'seeker' && (event.kind === 'chat' || (event.kind === 'fullscreen' && event.payload === 'false'))) {
        const recruiter = await prisma.user.findUnique({
          where: { id: recruiterId },
          select: { email: true, name: true },
        });
        if (recruiter?.email) {
          const meetingUrl = `${getEnv().FRONTEND_ORIGIN}/interview/${encodeURIComponent(applicationId)}`;
          const isFullscreenWarning = event.kind === 'fullscreen';
          const subject = isFullscreenWarning
            ? `Fullscreen warning: ${application.user.name} left the interview fullscreen`
            : `New interview message from ${application.user.name}`;
          const text = isFullscreenWarning
            ? `Hi ${recruiter.name},\n\n${application.user.name} exited fullscreen during the ${application.job.title} interview.\n\nOpen the interview room: ${meetingUrl}`
            : `Hi ${recruiter.name},\n\n${application.user.name} sent a message in the ${application.job.title} interview:\n\n${event.payload}\n\nOpen the interview room: ${meetingUrl}`;
          void sendEmail({
            to: recruiter.email,
            subject,
            text,
            template: isFullscreenWarning ? 'interview_fullscreen_warning' : 'interview_candidate_message',
          }).catch((error) => console.error('Failed to notify recruiter about interview activity:', error));
        }
      }
      res.status(201).json({ event: created });
    } catch (error) { next(error); }
  });

  router.get('/:applicationId/session', async (req, res, next) => {
    try {
      const { applicationId } = paramsSchema.parse(req.params);
      const application = await getParticipantApplication(applicationId, req.user!.id, req.user!.role);
      res.json({ sessionId: application.interviewSessionId });
    } catch (error) { next(error); }
  });

  router.post('/:applicationId/session', async (req, res, next) => {
    try {
      const { applicationId } = paramsSchema.parse(req.params);
      const application = await getParticipantApplication(applicationId, req.user!.id, req.user!.role);
      if (req.user!.role !== 'recruiter' || application.job.recruiterId !== req.user!.id) {
        throw new AppError(403, 'FORBIDDEN', 'Only the job recruiter can start an interview session');
      }
      const sessionId = randomUUID();
      await prisma.application.update({ where: { id: applicationId }, data: { interviewSessionId: sessionId } });
      res.json({ sessionId });
    } catch (error) { next(error); }
  });

  router.post('/:applicationId/session/end', async (req, res, next) => {
    try {
      const { applicationId } = paramsSchema.parse(req.params);
      const application = await getParticipantApplication(applicationId, req.user!.id, req.user!.role);
      if (req.user!.role !== 'recruiter' || application.job.recruiterId !== req.user!.id) {
        throw new AppError(403, 'FORBIDDEN', 'Only the job recruiter can end the interview');
      }
      const { sessionId } = z.object({ sessionId: z.string().trim().min(1).max(120) }).parse(req.body);
      if (application.interviewSessionId === sessionId) {
        await prisma.application.update({ where: { id: applicationId }, data: { interviewSessionId: null } });
      }
      res.json({ ended: true });
    } catch (error) { next(error); }
  });

  return router;
}
