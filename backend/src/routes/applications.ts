import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { sendEmail, type EmailAttachment } from '../lib/email.js';
import {
  RESUMES_DIR,
  resolveSafeFilePath,
  sanitizeDownloadFilename,
} from '../lib/fileValidation.js';
import { hasActivePaidPlan } from '../lib/plans.js';
import { prisma } from '../lib/prisma.js';
import {
  loadUserProfileCompletion,
  MINIMUM_PROFILE_COMPLETION,
} from '../lib/profileCompletion.js';
import {
  getObjectFromR2,
  getPrivateBucket,
  isR2Configured,
} from '../lib/r2Storage.js';
import {
  formatDisplayDate,
  serializeJob,
} from '../lib/serializers.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildHrApplicationEmailHtml(params: {
  applicantName: string;
  jobTitle: string;
  hasAttachment: boolean;
  profileUrl: string;
}): string {
  const safeName = escapeHtml(params.applicantName);
  const safeTitle = escapeHtml(params.jobTitle);
  const safeUrl = escapeHtml(params.profileUrl);
  const resumeLabel = params.hasAttachment
    ? '<span style="color:#0F172A;font-weight:600;">Attached</span>'
    : '<span style="color:#64748B;font-weight:500;">Not attached</span>';

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>New Job Application</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
            <!-- Header -->
            <tr>
              <td style="padding:24px 28px 20px 28px;border-bottom:1px solid #E2E8F0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="left" style="font-size:22px;font-weight:800;letter-spacing:-0.02em;line-height:1;">
                      <span style="color:#0F172A;">Mile</span><span style="color:#F97316;">Hunt</span>
                    </td>
                    <td align="right">
                      <span style="display:inline-block;background-color:#FFF7ED;color:#F97316;border:1px solid #FED7AA;font-size:10px;font-weight:700;letter-spacing:0.06em;padding:5px 10px;border-radius:999px;">NEW APPLICATION</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <!-- Body -->
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 12px 0;font-size:15px;font-weight:600;color:#0F172A;">Hi HR Team,</p>
                <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#334155;">
                  <strong style="color:#0F172A;">${safeName}</strong> is interested in the active job opportunity for <strong style="color:#0F172A;">${safeTitle}</strong> and has applied through Milehunt.in.
                </p>

                <!-- Summary Box -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin-bottom:24px;">
                  <tr>
                    <td style="padding:16px 20px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:14px;line-height:1.6;">
                        <tr>
                          <td style="padding:4px 0;color:#64748B;width:130px;">Applicant Name</td>
                          <td style="padding:4px 0;color:#0F172A;font-weight:600;">${safeName}</td>
                        </tr>
                        <tr>
                          <td style="padding:4px 0;color:#64748B;">Applied Job</td>
                          <td style="padding:4px 0;color:#0F172A;font-weight:600;">${safeTitle}</td>
                        </tr>
                        <tr>
                          <td style="padding:4px 0;color:#64748B;">Resume / CV</td>
                          <td style="padding:4px 0;">${resumeLabel}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <!-- CTA Button -->
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:8px;">
                  <tr>
                    <td align="center" style="border-radius:10px;background-color:#F97316;">
                      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">View Candidate Profile</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <!-- Footer -->
            <tr>
              <td style="padding:18px 28px 24px 28px;border-top:1px solid #E2E8F0;background-color:#FFFFFF;">
                <p style="margin:0 0 8px 0;font-size:13px;line-height:1.5;color:#475569;">
                  Thanks &amp; regards,<br />
                  <strong style="color:#0F172A;">Milehunt.in Notification System</strong>
                </p>
                <p style="margin:0;font-size:12px;color:#94A3B8;">
                  <a href="https://milehunt.in" target="_blank" rel="noopener noreferrer" style="color:#F97316;text-decoration:none;font-weight:600;">milehunt.in</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

const applyBodySchema = z
  .object({
    resumeId: z.string().trim().max(120).optional(),
  })
  .optional();

async function loadApplicantResumeAttachment(
  userId: string,
  preferredResumeId?: string
): Promise<EmailAttachment | null> {
  let storedName = '';
  try {
    let resumeRow =
      preferredResumeId && preferredResumeId !== 'primary'
        ? await prisma.userResume.findFirst({
            where: { id: preferredResumeId, userId },
            select: { storedName: true, displayName: true, fileData: true },
          })
        : null;

    if (!resumeRow) {
      resumeRow = await prisma.userResume.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { storedName: true, displayName: true, fileData: true },
      });
    }

    storedName = (resumeRow?.storedName ?? '').trim();
    let displayName = (resumeRow?.displayName ?? '').trim();
    const dbBytes = resumeRow?.fileData ? Buffer.from(resumeRow.fileData) : null;

    if (!storedName && (!dbBytes || dbBytes.length === 0)) {
      const profile = await prisma.userProfile.findUnique({
        where: { userId },
        select: { resumeUrl: true, resumeName: true },
      });
      // Keep the full key/path so Cloudflare R2 keys like resumes/<userId>/<uuid>.pdf resolve intact.
      storedName = (profile?.resumeUrl ?? '').trim();
      displayName = (profile?.resumeName ?? '').trim() || path.posix.basename(storedName);
    }

    if (!storedName && (!dbBytes || dbBytes.length === 0)) return null;

    const ext =
      path.extname(storedName || displayName).toLowerCase() || '.pdf';
    const fallbackContentType =
      ext === '.pdf'
        ? 'application/pdf'
        : ext === '.docx'
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : ext === '.doc'
            ? 'application/msword'
            : 'application/octet-stream';
    const filename = sanitizeDownloadFilename(
      displayName || path.posix.basename(storedName) || 'resume',
      ext
    );

    // 1. Prefer PostgreSQL bytes when present (non-R2 uploads survive ephemeral disk wipes)
    if (dbBytes && dbBytes.length > 0) {
      return {
        filename,
        content: dbBytes.toString('base64'),
        contentType: fallbackContentType,
      };
    }

    // 2. Load from private Cloudflare R2 storage (used in production when R2 is configured)
    if (storedName && isR2Configured()) {
      const remote = await getObjectFromR2(getPrivateBucket(), storedName);
      if (remote && remote.buffer.length > 0) {
        return {
          filename,
          content: remote.buffer.toString('base64'),
          contentType: remote.contentType || fallbackContentType,
        };
      }
    }

    // 3. Fallback to local uploads directory (single-segment filenames only)
    if (storedName) {
      const fullPath = resolveSafeFilePath(RESUMES_DIR, storedName);
      if (fullPath) {
        const fileBuffer = await fs.readFile(fullPath);
        if (fileBuffer.length > 0) {
          return {
            filename,
            content: fileBuffer.toString('base64'),
            contentType: fallbackContentType,
          };
        }
      }
    }

    console.warn(
      `Could not load resume bytes for user ${userId} (storedName="${storedName}")`
    );
    return null;
  } catch (err) {
    console.warn(
      `Failed to load resume attachment for user ${userId} (storedName="${storedName}"):`,
      err
    );
    return null;
  }
}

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
          interviewAt: row.interviewAt,
          interviewUrl: row.interviewUrl,
          interviewNote: row.interviewNote,
          job: serializeJob(row.job),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:jobId', async (req, res, next) => {
    try {
      const completionPercent = await loadUserProfileCompletion(req.user!.id);
      if (completionPercent < MINIMUM_PROFILE_COMPLETION) {
        throw new AppError(
          403,
          'PROFILE_INCOMPLETE',
          `Please complete at least ${MINIMUM_PROFILE_COMPLETION}% of your profile to apply for a job (currently ${completionPercent}%).`,
          { completionPercent }
        );
      }

      const { jobId } = jobIdParamSchema.parse(req.params);
      const bodyParsed = applyBodySchema.parse(req.body);
      const selectedResumeId = bodyParsed?.resumeId;
      const job = await prisma.job.findUnique({
        where: { id: jobId },
        select: {
          id: true,
          title: true,
          company: true,
          slug: true,
          hrEmail: true,
          hiringGroup: true,
          moderationStatus: true,
          recruiter: { select: { status: true, email: true, role: true } },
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

      let hrEmailStatus: 'not_configured' | 'sent' | 'failed' =
        'not_configured';
      const recipientHrEmail =
        job.hrEmail?.trim() ||
        (job.recruiter?.role === 'recruiter'
          ? job.recruiter.email?.trim() || ''
          : '');
      if (recipientHrEmail) {
        try {
          const applicantName = req.user!.name;
          const applicantEmail = req.user!.email;
          const profileUrl = `https://milehunt.in/members/${encodeURIComponent(req.user!.id)}`;
          const attachment = await loadApplicantResumeAttachment(
            req.user!.id,
            selectedResumeId
          );

          const emailBody = [
            'Hi HR Team,',
            '',
            `${applicantName} is interested in the active job opportunity for ${job.title} and has applied through Milehunt.in.`,
            '',
            `- Applicant Name: ${applicantName}`,
            `- Applied Job: ${job.title}`,
            `- Resume / CV: ${attachment ? 'Attached' : 'Not attached'}`,
            `- View Candidate Profile: ${profileUrl}`,
            '',
            'Thanks & regards,',
            'Milehunt.in Notification System',
            'https://milehunt.in',
          ].join('\n');

          const emailHtml = buildHrApplicationEmailHtml({
            applicantName,
            jobTitle: job.title,
            hasAttachment: Boolean(attachment),
            profileUrl,
          });

          await sendEmail({
            to: recipientHrEmail,
            replyTo: applicantEmail,
            subject: `New Job Application: ${job.title} — ${applicantName} via MileHunt`,
            text: emailBody,
            html: emailHtml,
            template: 'hr_job_application',
            ...(attachment ? { attachments: [attachment] } : {}),
          });
          hrEmailStatus = 'sent';
        } catch (emailErr) {
          hrEmailStatus = 'failed';
          console.error(
            `Failed to send HR application email for job #${job.id}:`,
            emailErr
          );
        }
      }

      res.status(201).json({
        hrEmailStatus,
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
