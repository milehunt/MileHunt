import { Resend } from 'resend';
import { AppError } from '../middleware/errorHandler.js';
import { getEnv } from './env.js';

export async function sendOtpEmail(params: {
  to: string;
  name: string;
  code: string;
}): Promise<void> {
  const env = getEnv();
  const apiKey =
    env.RESEND_API_KEY ||
    (env.SMTP_HOST === 'smtp.resend.com' ? env.SMTP_PASS : '');

  if (!apiKey) {
    console.error('Resend error: RESEND_API_KEY is not configured');
    throw new AppError(502, 'EMAIL_SEND_FAILED', 'Could not send code');
  }

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: params.to,
      subject: `${params.code} is your MileHunt verification code`,
      text: [
        `Hi ${params.name},`,
        '',
        `Your MileHunt verification code is: ${params.code}`,
        '',
        'This code expires in 10 minutes and can only be used once.',
        'If you did not create a MileHunt account, you can ignore this email.',
      ].join('\n'),
    });

    if (error) {
      console.error('Resend API returned an error:', error);
      throw new AppError(502, 'EMAIL_SEND_FAILED', 'Could not send code');
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Failed to send OTP email via Resend:', err);
    throw new AppError(502, 'EMAIL_SEND_FAILED', 'Could not send code');
  }
}
