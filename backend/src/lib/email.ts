import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { getEnv } from './env.js';
import { prisma } from './prisma.js';

export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  template?: string;
  attachments?: EmailAttachment[];
}

function getResendApiKey(env: ReturnType<typeof getEnv>): string {
  if (env.RESEND_API_KEY) return env.RESEND_API_KEY;
  if (env.SMTP_HOST === 'smtp.resend.com' && env.SMTP_PASS) {
    return env.SMTP_PASS;
  }
  return '';
}

async function recordEmailLog(entry: {
  to: string;
  subject: string;
  template: string;
  status: 'sent' | 'failed';
  error?: string;
  bodyHtml?: string;
  bodyText?: string;
}): Promise<void> {
  try {
    await prisma.emailLog.create({
      data: {
        to: entry.to,
        subject: entry.subject,
        template: entry.template,
        status: entry.status,
        error: entry.error ?? '',
        bodyHtml: entry.bodyHtml ?? '',
        bodyText: entry.bodyText ?? '',
      },
    });
  } catch {
    // Non-blocking audit log so email delivery still succeeds if DB log fails
  }
}

export async function sendEmail(payload: EmailPayload): Promise<void> {
  const env = getEnv();
  const resendApiKey = getResendApiKey(env);
  const template = payload.template ?? 'general';

  try {
    // Prefer Resend HTTPS API (port 443) over SMTP so outbound email works on
    // Render free tier where SMTP ports 25/465/587 are blocked.
    if (resendApiKey) {
      const resend = new Resend(resendApiKey);
      const { error } = await resend.emails.send({
        from: env.EMAIL_FROM,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        ...(payload.html ? { html: payload.html } : {}),
        ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
        ...(payload.attachments?.length
          ? {
              attachments: payload.attachments.map((att) => ({
                filename: att.filename,
                content: Buffer.isBuffer(att.content)
                  ? att.content.toString('base64')
                  : att.content,
                ...(att.contentType ? { contentType: att.contentType } : {}),
              })),
            }
          : {}),
      });

      if (error) {
        throw new Error(
          `Resend API error (${error.name ?? 'error'}): ${error.message}`
        );
      }
      await recordEmailLog({
        to: payload.to,
        subject: payload.subject,
        template,
        status: 'sent',
        bodyHtml: payload.html,
        bodyText: payload.text,
      });
      return;
    }

    if (!env.SMTP_HOST) {
      throw new Error(
        'No email transport configured (set RESEND_API_KEY or SMTP_HOST)'
      );
    }

    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE ?? env.SMTP_PORT === 465,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      ...(env.SMTP_USER
        ? {
            auth: {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            },
          }
        : {}),
    });

    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      ...(payload.html ? { html: payload.html } : {}),
      ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
      ...(payload.attachments?.length
        ? {
            attachments: payload.attachments.map((att) => ({
              filename: att.filename,
              content: Buffer.isBuffer(att.content)
                ? att.content
                : Buffer.from(att.content, 'base64'),
              ...(att.contentType ? { contentType: att.contentType } : {}),
            })),
          }
        : {}),
    });

    await recordEmailLog({
      to: payload.to,
      subject: payload.subject,
      template,
      status: 'sent',
      bodyHtml: payload.html,
      bodyText: payload.text,
    });
  } catch (err) {
    await recordEmailLog({
      to: payload.to,
      subject: payload.subject,
      template,
      status: 'failed',
      error: err instanceof Error ? err.message : String(err),
      bodyHtml: payload.html,
      bodyText: payload.text,
    });
    throw err;
  }
}
