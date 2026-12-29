import { sendEmail } from './email.js';
import { getEnv } from './env.js';
import { prisma } from './prisma.js';
import { getProfileCompletionChecks } from './profileCompletion.js';

const REMINDER_THRESHOLD = 80;
const REMINDER_HOUR_IST = 16; // 4:00 PM IST
const CHECK_INTERVAL_MS = 60 * 1000;
const TEMPLATE_NAME = 'profile_completion_reminder';

export interface ProfileCompletionInput {
  name: string;
  role?: string;
  companyName?: string;
  companyWebsite?: string;
  city?: string;
  state?: string;
  headline?: string;
  bio?: string;
  location?: string;
  phone?: string;
  currentRole?: string;
  currentCompany?: string;
  companyLegalName?: string;
  companyLogoUrl?: string;
  companyIndustry?: string;
  companySize?: string;
  companyType?: string;
  companyAddress?: string;
  companyState?: string;
  companyPinCode?: string;
  companyAbout?: string;
  summary?: string;
  preferredLocations?: string[];
  preferredRole?: string;
  skills?: string[];
  experience?: unknown;
  education?: unknown;
  resumeName?: string;
  resumeUrl?: string;
  resumesCount?: number;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
}

export function calculateProfileCompletion(input: ProfileCompletionInput): {
  percent: number;
  missing: string[];
} {
  const checks = getProfileCompletionChecks(
    input.name,
    input,
    (input.resumesCount ?? 0) > 0,
    {
      role: input.role,
      companyName: input.companyName,
      companyWebsite: input.companyWebsite,
      city: input.city,
      state: input.state,
    }
  );

  const completed = checks.filter((c) => c.done).length;
  const percent = Math.round((completed / checks.length) * 100);
  const missing = checks.filter((c) => !c.done).map((c) => c.label);
  return { percent, missing };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildProfileReminderEmail(params: {
  name: string;
  percent: number;
  missing: string[];
  profileUrl: string;
}): { subject: string; text: string; html: string } {
  const safeName = escapeHtml(params.name || 'there');
  const safeUrl = escapeHtml(params.profileUrl);
  const topMissing = params.missing.slice(0, 5);
  const clamped = Math.max(0, Math.min(100, params.percent));

  const subject = `Your MileHunt profile is ${clamped}% complete — finish it to stand out`;

  const text = [
    `Hi ${params.name || 'there'},`,
    '',
    `Your MileHunt profile is currently ${clamped}% complete. Profiles that are 80% or more complete get noticeably more attention from recruiters.`,
    '',
    ...(topMissing.length > 0
      ? ['Quick items to add:', ...topMissing.map((m) => `- ${m}`), '']
      : []),
    `Complete your profile here: ${params.profileUrl}`,
    '',
    'Thanks & regards,',
    'MileHunt Team',
    'https://milehunt.in',
  ].join('\n');

  const missingHtml = topMissing
    .map(
      (item) =>
        `<li style="margin:4px 0;color:#334155;font-size:13px;">${escapeHtml(item)}</li>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Complete Your MileHunt Profile</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px 20px 28px;border-bottom:1px solid #E2E8F0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="left" style="font-size:22px;font-weight:800;letter-spacing:-0.02em;line-height:1;">
                      <span style="color:#0F172A;">Mile</span><span style="color:#F97316;">Hunt</span>
                    </td>
                    <td align="right">
                      <span style="display:inline-block;background-color:#FFF7ED;color:#F97316;border:1px solid #FED7AA;font-size:10px;font-weight:700;letter-spacing:0.06em;padding:5px 10px;border-radius:999px;">PROFILE REMINDER</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 12px 0;font-size:15px;font-weight:600;color:#0F172A;">Hi ${safeName},</p>
                <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#334155;">
                  Your MileHunt profile is currently <strong style="color:#0F172A;">${clamped}% complete</strong>. Reaching <strong style="color:#0F172A;">80%+</strong> helps recruiters discover you faster and makes applying effortless.
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin-bottom:22px;">
                  <tr>
                    <td style="padding:16px 20px;">
                      <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;color:#0F172A;">Profile completion: ${clamped}%</p>
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#E2E8F0;border-radius:999px;overflow:hidden;height:8px;">
                        <tr>
                          <td width="${clamped}%" style="background-color:#F97316;height:8px;font-size:0;line-height:0;">&nbsp;</td>
                          <td width="${100 - clamped}%" style="height:8px;font-size:0;line-height:0;">&nbsp;</td>
                        </tr>
                      </table>
                      ${
                        missingHtml
                          ? `<p style="margin:14px 0 6px 0;font-size:12px;font-weight:700;color:#0F172A;">Quick items left to add:</p><ul style="margin:0;padding-left:18px;">${missingHtml}</ul>`
                          : ''
                      }
                    </td>
                  </tr>
                </table>

                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="center" style="border-radius:10px;background-color:#F97316;">
                      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">Complete Your Profile</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px 24px 28px;border-top:1px solid #E2E8F0;background-color:#FFFFFF;">
                <p style="margin:0 0 6px 0;font-size:13px;line-height:1.5;color:#475569;">
                  Thanks &amp; regards,<br />
                  <strong style="color:#0F172A;">MileHunt Team</strong>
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

  return { subject, text, html };
}

function getIstClock(now = new Date()): {
  dateKey: string;
  hour: number;
  minute: number;
  startOfDayUtc: Date;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));

  // IST is fixed UTC+05:30
  const startOfDayUtc = new Date(`${year}-${month}-${day}T00:00:00+05:30`);
  return { dateKey: `${year}-${month}-${day}`, hour, minute, startOfDayUtc };
}

export async function sendIncompleteProfileReminders(now = new Date()): Promise<{
  checked: number;
  sent: number;
  skippedAlreadySent: number;
  failed: number;
}> {
  const env = getEnv();
  const baseUrl = (env.FRONTEND_URL || env.FRONTEND_ORIGIN).replace(/\/+$/, '');
  const profileUrl = `${baseUrl}/profile`;
  const { startOfDayUtc } = getIstClock(now);

  const users = await prisma.user.findMany({
    where: {
      role: { in: ['seeker', 'recruiter'] },
      status: 'Active',
      emailVerified: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      companyName: true,
      companyWebsite: true,
      city: true,
      state: true,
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
      _count: {
        select: {
          resumes: true,
        },
      },
    },
  });

  let sent = 0;
  let skippedAlreadySent = 0;
  let failed = 0;

  for (const user of users) {
    const { percent, missing } = calculateProfileCompletion({
      name: user.name,
      role: user.role,
      companyName: user.companyName,
      companyWebsite: user.companyWebsite,
      city: user.city,
      state: user.state,
      ...(user.profile ?? {}),
      resumesCount: user._count.resumes,
    });

    if (percent >= REMINDER_THRESHOLD) continue;

    // Avoid sending more than once per IST calendar day even across restarts
    const alreadySent = await prisma.emailLog.findFirst({
      where: {
        to: user.email,
        template: TEMPLATE_NAME,
        status: 'sent',
        createdAt: { gte: startOfDayUtc },
      },
      select: { id: true },
    });

    if (alreadySent) {
      skippedAlreadySent += 1;
      continue;
    }

    const email = buildProfileReminderEmail({
      name: user.name,
      percent,
      missing,
      profileUrl,
    });

    try {
      await sendEmail({
        to: user.email,
        subject: email.subject,
        text: email.text,
        html: email.html,
        template: TEMPLATE_NAME,
      });
      sent += 1;
    } catch (err) {
      failed += 1;
      console.error(
        `[profile-reminder] Failed sending to user ${user.id}:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  return { checked: users.length, sent, skippedAlreadySent, failed };
}

let schedulerTimer: NodeJS.Timeout | null = null;
let lastRunDateKey = '';
let isRunning = false;

export function startProfileReminderScheduler(): void {
  if (schedulerTimer || process.env.NODE_ENV === 'test') return;

  const tick = () => {
    if (isRunning) return;
    const { dateKey, hour } = getIstClock();
    // Trigger once per IST day during the 4:00 PM – 4:59 PM IST window
    if (hour !== REMINDER_HOUR_IST || lastRunDateKey === dateKey) return;

    lastRunDateKey = dateKey;
    isRunning = true;
    void sendIncompleteProfileReminders()
      .then((summary) => {
        console.info(
          `[profile-reminder] date=${dateKey} checked=${summary.checked} sent=${summary.sent} skipped=${summary.skippedAlreadySent} failed=${summary.failed}`
        );
      })
      .catch((err) => {
        console.error('[profile-reminder] Scheduler run failed:', err);
      })
      .finally(() => {
        isRunning = false;
      });
  };

  schedulerTimer = setInterval(tick, CHECK_INTERVAL_MS);
  schedulerTimer.unref?.();
  tick();
}
