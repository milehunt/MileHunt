import { Router } from 'express';
import { z } from 'zod';
import { hasActivePaidPlan } from '../lib/plans.js';
import { prisma } from '../lib/prisma.js';
import { sendEmail } from '../lib/email.js';
import { getEnv } from '../lib/env.js';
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

const applicationIdParamSchema = z.object({
  applicationId: z.string().trim().min(1, 'Application ID is required').max(120),
});

const candidateIdParamSchema = z.object({
  candidateId: z.string().trim().min(1, 'Candidate ID is required').max(120),
});

const STATUS_STEP_INDEX: Record<string, number> = {
  Applied: 0,
  'Under Review': 1,
  Shortlisted: 2,
  'Interview Scheduled': 3,
  Hired: 3,
  Rejected: 0,
};

const updateApplicationStatusSchema = z.object({
  status: z.enum([
    'Applied',
    'Under Review',
    'Shortlisted',
    'Interview Scheduled',
    'Hired',
    'Rejected',
  ]),
  note: z.string().trim().max(500).optional(),
});

const scheduleInterviewSchema = z.object({
  interviewAt: z.string().datetime({ offset: true }).refine(
    (value) => new Date(value).getTime() > Date.now(),
    'Interview time must be in the future'
  ),
  interviewNote: z.string().trim().max(1000).optional(),
});

const candidateSearchSchema = z.object({
  q: z.string().trim().max(120).optional(),
});

export function createRecruiterRouter() {
  const router = Router();

  router.use(requireAuth, requireRole('recruiter'));

  // List only this recruiter's own jobs with applicant counts
  router.get('/jobs', async (req, res, next) => {
    try {
      const jobs = await prisma.job.findMany({
        where: { recruiterId: req.user!.id },
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: { applications: true },
          },
        },
      });

      res.json({
        items: jobs.map((job) => ({
          ...serializeJob(job),
          applicantsCount: job._count.applications,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  // List applicants for a job ONLY if this recruiter owns that job
  router.get('/jobs/:jobId/applicants', async (req, res, next) => {
    try {
      const { jobId } = jobIdParamSchema.parse(req.params);
      const job = await prisma.job.findUnique({
        where: { id: jobId },
        select: { id: true, title: true, recruiterId: true },
      });

      if (!job) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
      }

      if (job.recruiterId !== req.user!.id) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You can only view applicants for your own jobs'
        );
      }

      const applications = await prisma.application.findMany({
        where: { jobId },
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              city: true,
              verified: true,
              plan: true,
              planExpiresAt: true,
              profile: {
                select: {
                  headline: true,
                  currentRole: true,
                  currentCompany: true,
                  summary: true,
                  location: true,
                  totalExperience: true,
                  noticePeriod: true,
                  preferredRole: true,
                  preferredLocations: true,
                  skills: true,
                  resumeName: true,
                  resumeSize: true,
                  resumeUrl: true,
                  openToWork: true,
                },
              },
            },
          },
        },
      });

      const mappedApplicants = applications.map((app) => {
        const priority =
          (app.user.plan === 'seeker_pass' &&
            hasActivePaidPlan(app.user.plan, app.user.planExpiresAt)) ||
          app.note.startsWith('[Priority Seeker]');
        return {
          id: app.id,
          jobId: app.jobId,
          userId: app.userId,
          status: app.status,
          stepIndex: app.stepIndex,
          appliedDate: app.appliedDate,
          note: app.note,
          interviewAt: app.interviewAt,
          interviewUrl: app.interviewUrl,
          interviewNote: app.interviewNote,
          priority,
          applicant: {
            id: app.user.id,
            name: app.user.name,
            email: app.user.email,
            city: app.user.city,
            verified: app.user.verified,
            headline: app.user.profile?.headline ?? '',
            currentRole: app.user.profile?.currentRole ?? '',
            currentCompany: app.user.profile?.currentCompany ?? '',
            summary: app.user.profile?.summary ?? '',
            location: app.user.profile?.location ?? app.user.city,
            totalExperience: app.user.profile?.totalExperience ?? '',
            noticePeriod: app.user.profile?.noticePeriod ?? '',
            preferredRole: app.user.profile?.preferredRole ?? '',
            preferredLocations: app.user.profile?.preferredLocations ?? [],
            skills: app.user.profile?.skills ?? [],
            openToWork: app.user.profile?.openToWork ?? true,
            resumeName: app.user.profile?.resumeName ?? '',
            resumeSize: app.user.profile?.resumeSize ?? '',
            hasResume: Boolean(app.user.profile?.resumeUrl),
            resumeUrl: app.user.profile?.resumeUrl
              ? `/api/profile/resumes/${app.user.id}`
              : '',
          },
        };
      });
      mappedApplicants.sort((a, b) => Number(b.priority) - Number(a.priority));

      res.json({
        job: { id: job.id, title: job.title },
        items: mappedApplicants,
      });
    } catch (err) {
      next(err);
    }
  });

  // Update application status ONLY for a job owned by this recruiter
  router.patch('/applications/:applicationId/status', async (req, res, next) => {
    try {
      const { applicationId } = applicationIdParamSchema.parse(req.params);
      const data = updateApplicationStatusSchema.parse(req.body);

      const application = await prisma.application.findUnique({
        where: { id: applicationId },
        include: {
          job: { select: { recruiterId: true, title: true, company: true } },
          user: { select: { name: true, email: true } },
        },
      });

      if (!application) {
        throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
      }

      if (application.job.recruiterId !== req.user!.id) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You can only update applications for your own jobs'
        );
      }

      const preservedNote =
        data.note !== undefined
          ? application.note.startsWith('[Priority Seeker]') &&
            !data.note.startsWith('[Priority Seeker]')
            ? `[Priority Seeker] ${data.note}`.slice(0, 500)
            : data.note
          : undefined;

      const updated = await prisma.application.update({
        where: { id: applicationId },
        data: {
          status: data.status,
          stepIndex: STATUS_STEP_INDEX[data.status] ?? 0,
          ...(preservedNote !== undefined ? { note: preservedNote } : {}),
        },
      });

      if (application.status !== updated.status && ['Shortlisted', 'Interview Scheduled', 'Hired', 'Rejected'].includes(updated.status)) {
        const statusCopy: Record<string, { subject: string; message: string }> = {
          Shortlisted: {
            subject: `You have been shortlisted for ${application.job.title}`,
            message: `Good news — the recruiter has shortlisted your application for ${application.job.title} at ${application.job.company}.`,
          },
          'Interview Scheduled': {
            subject: `Interview stage update for ${application.job.title}`,
            message: `The recruiter has moved your application for ${application.job.title} at ${application.job.company} to the interview stage. Open My Applications for the interview details and room link.`,
          },
          Hired: {
            subject: `Congratulations — you were hired for ${application.job.title}`,
            message: `Congratulations! The recruiter marked your application for ${application.job.title} at ${application.job.company} as hired.`,
          },
          Rejected: {
            subject: `Application update for ${application.job.title}`,
            message: `The recruiter has updated your application for ${application.job.title} at ${application.job.company}. Sign in to MileHunt to review the status.`,
          },
        };
        const notification = statusCopy[updated.status];
        const applicationsUrl = `${getEnv().FRONTEND_ORIGIN}/applications`;
        void sendEmail({
          to: application.user.email,
          subject: notification.subject,
          text: `Hi ${application.user.name},\n\n${notification.message}\n\nView your applications: ${applicationsUrl}`,
          template: `application_status_${updated.status.toLowerCase().replaceAll(' ', '_')}`,
        }).catch((error) => console.error('Failed to send application status email:', error));
      }

      res.json({
        application: {
          id: updated.id,
          jobId: updated.jobId,
          userId: updated.userId,
          status: updated.status,
          stepIndex: updated.stepIndex,
          appliedDate: updated.appliedDate,
          note: updated.note,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Schedule an interview only for an application to a job owned by this recruiter.
  router.patch('/applications/:applicationId/interview', async (req, res, next) => {
    try {
      const { applicationId } = applicationIdParamSchema.parse(req.params);
      const data = scheduleInterviewSchema.parse(req.body);
      const application = await prisma.application.findUnique({
        where: { id: applicationId },
        include: {
          job: { select: { recruiterId: true, title: true, company: true } },
          user: { select: { name: true, email: true } },
        },
      });

      if (!application) {
        throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
      }
      if (application.job.recruiterId !== req.user!.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only schedule interviews for your own jobs');
      }
      if (application.status === 'Rejected' || application.status === 'Hired') {
        throw new AppError(400, 'APPLICATION_CLOSED', 'This application is closed');
      }

      const updated = await prisma.application.update({
        where: { id: applicationId },
        data: {
          status: 'Interview Scheduled',
          stepIndex: STATUS_STEP_INDEX['Interview Scheduled'],
          interviewAt: new Date(data.interviewAt),
          interviewUrl: null,
          interviewNote: data.interviewNote?.trim() || null,
        },
      });

      const dateLabel = updated.interviewAt!.toLocaleString('en-IN', {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      });
      const meetingUrl = `${getEnv().FRONTEND_ORIGIN}/interview/${encodeURIComponent(applicationId)}`;
      void sendEmail({
        to: application.user.email,
        subject: `Interview scheduled: ${application.job.title} at ${application.job.company}`,
        text: [
          `Hi ${application.user.name},`,
          '',
          `An interview has been scheduled for ${application.job.title} at ${application.job.company}.`,
          `When: ${dateLabel} (IST)`,
          `Join your MileHunt interview: ${meetingUrl}`,
          ...(updated.interviewNote ? [`Note: ${updated.interviewNote}`] : []),
          '',
          'You can review the interview details from My Applications on MileHunt.',
        ].join('\n'),
        template: 'candidate_interview_scheduled',
      }).catch((error) => console.error('Failed to send interview email:', error));

      res.json({
        application: {
          id: updated.id,
          status: updated.status,
          stepIndex: updated.stepIndex,
          interviewAt: updated.interviewAt,
          interviewUrl: meetingUrl,
          interviewNote: updated.interviewNote,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // List real active Open-to-Work seekers + this recruiter's shortlisted IDs
  router.get('/candidates', async (req, res, next) => {
    try {
      const { q } = candidateSearchSchema.parse(req.query);
      const [seekers, shortlists] = await Promise.all([
        prisma.user.findMany({
          where: {
            role: 'seeker',
            status: 'Active',
            emailVerified: true,
            OR: [
              { profile: { is: { openToWork: true } } },
              { profile: { is: null } },
            ],
          },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            email: true,
            city: true,
            verified: true,
            plan: true,
            planExpiresAt: true,
            profile: {
              select: {
                headline: true,
                location: true,
                skills: true,
                openToWork: true,
              },
            },
          },
        }),
        prisma.recruiterShortlist.findMany({
          where: { recruiterId: req.user!.id },
          select: { candidateId: true },
        }),
      ]);

      const mapped = seekers.map((u) => {
        const priority =
          u.plan === 'seeker_pass' &&
          hasActivePaidPlan(u.plan, u.planExpiresAt);
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.profile?.headline || 'Job Seeker',
          city: u.profile?.location || u.city || 'India',
          verified: u.verified,
          priority,
          skills: u.profile?.skills ?? [],
        };
      });

      const query = q?.toLowerCase() ?? '';
      const filtered = query
        ? mapped.filter((c) =>
            `${c.name} ${c.role} ${c.city} ${c.skills.join(' ')}`
              .toLowerCase()
              .includes(query)
          )
        : mapped;

      filtered.sort((a, b) => Number(b.priority) - Number(a.priority));

      res.json({
        items: filtered,
        shortlistedCandidateIds: shortlists.map((s) => s.candidateId),
      });
    } catch (err) {
      next(err);
    }
  });

  // Get this recruiter's shortlist
  router.get('/shortlist', async (req, res, next) => {
    try {
      const shortlists = await prisma.recruiterShortlist.findMany({
        where: {
          recruiterId: req.user!.id,
          candidate: { status: 'Active', emailVerified: true },
        },
        orderBy: { createdAt: 'desc' },
        include: {
          candidate: {
            select: {
              id: true,
              name: true,
              email: true,
              city: true,
              verified: true,
              plan: true,
              planExpiresAt: true,
              profile: {
                select: {
                  headline: true,
                  location: true,
                  skills: true,
                },
              },
            },
          },
        },
      });

      res.json({
        shortlistedCandidateIds: shortlists.map((s) => s.candidateId),
        items: shortlists.map((s) => ({
          id: s.candidate.id,
          name: s.candidate.name,
          email: s.candidate.email,
          role: s.candidate.profile?.headline || 'Job Seeker',
          city: s.candidate.profile?.location || s.candidate.city || 'India',
          verified: s.candidate.verified,
          priority:
            s.candidate.plan === 'seeker_pass' &&
            hasActivePaidPlan(s.candidate.plan, s.candidate.planExpiresAt),
          skills: s.candidate.profile?.skills ?? [],
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  // Shortlist a real seeker (scoped to this recruiter)
  router.post('/shortlist/:candidateId', async (req, res, next) => {
    try {
      const { candidateId } = candidateIdParamSchema.parse(req.params);
      const seeker = await prisma.user.findUnique({
        where: { id: candidateId },
        select: { id: true, role: true, status: true, emailVerified: true },
      });
      if (
        !seeker ||
        seeker.role !== 'seeker' ||
        seeker.status === 'Suspended' ||
        seeker.emailVerified === false
      ) {
        throw new AppError(404, 'CANDIDATE_NOT_FOUND', 'Candidate not found');
      }

      try {
        await prisma.recruiterShortlist.upsert({
          where: {
            recruiterId_candidateId: {
              recruiterId: req.user!.id,
              candidateId,
            },
          },
          update: {},
          create: {
            recruiterId: req.user!.id,
            candidateId,
          },
        });
      } catch (err: unknown) {
        if (
          !(
            err &&
            typeof err === 'object' &&
            'code' in err &&
            (err as { code?: string }).code === 'P2002'
          )
        ) {
          throw err;
        }
      }

      res.status(201).json({ shortlisted: true, candidateId });
    } catch (err) {
      next(err);
    }
  });

  // Remove candidate from this recruiter's shortlist
  router.delete('/shortlist/:candidateId', async (req, res, next) => {
    try {
      const { candidateId } = candidateIdParamSchema.parse(req.params);
      await prisma.recruiterShortlist.deleteMany({
        where: {
          recruiterId: req.user!.id,
          candidateId,
        },
      });

      res.json({ shortlisted: false, candidateId });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
