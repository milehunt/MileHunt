import { AppError } from '../middleware/errorHandler.js';
import { sendEmail } from './email.js';
import { buildVerificationCodeEmail } from './emailTemplates.js';

export async function sendOtpEmail(params: {
  to: string;
  name: string;
  code: string;
}): Promise<void> {
  const mail = buildVerificationCodeEmail(params);
  try {
    await sendEmail({
      to: params.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      template: mail.template,
    });
  } catch (err) {
    console.error('Failed to send OTP email:', err);
    throw new AppError(502, 'EMAIL_SEND_FAILED', 'Could not send code');
  }
}
