import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { getEnv } from './env.js';

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}

function getResendApiKey(env: ReturnType<typeof getEnv>): string {
  if (env.RESEND_API_KEY) return env.RESEND_API_KEY;
  if (env.SMTP_HOST === 'smtp.resend.com' && env.SMTP_PASS) {
    return env.SMTP_PASS;
  }
  return '';
}

export async function sendEmail(payload: EmailPayload): Promise<void> {
  const env = getEnv();
  const resendApiKey = getResendApiKey(env);

  // Prefer Resend HTTPS API (port 443) over SMTP so outbound email works on
  // Render free tier where SMTP ports 25/465/587 are blocked.
  if (resendApiKey) {
    const resend = new Resend(resendApiKey);
    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
    });

    if (error) {
      throw new Error(
        `Resend API error (${error.name ?? 'error'}): ${error.message}`
      );
    }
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
    ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
  });
}
