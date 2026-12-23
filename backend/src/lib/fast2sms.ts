import { getEnv } from './env.js';
import { AppError } from '../middleware/errorHandler.js';

const FAST2SMS_URL = 'https://www.fast2sms.com/dev/bulkV2';

export async function sendFast2SmsOtp(
  phoneNumber: string,
  otp: string
): Promise<void> {
  const env = getEnv();
  const apiKey = env.FAST2SMS_API_KEY.trim();

  if (!apiKey) {
    console.error('Fast2SMS error: FAST2SMS_API_KEY is not configured');
    throw new AppError(
      503,
      'SMS_NOT_CONFIGURED',
      'SMS verification service is not configured yet. Please contact support.'
    );
  }

  const message = `Your MileHunt verification OTP is ${otp}. Valid for 5 minutes.`;

  let res: Response;
  try {
    res = await fetch(FAST2SMS_URL, {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'q',
        message,
        numbers: phoneNumber,
      }),
    });
  } catch (err) {
    console.error('Fast2SMS network error:', err);
    throw new AppError(
      502,
      'SMS_SEND_FAILED',
      'Could not send OTP right now. Please try again.'
    );
  }

  let data: { return?: boolean; message?: string | string[] } | null = null;
  try {
    data = (await res.json()) as {
      return?: boolean;
      message?: string | string[];
    };
  } catch {
    data = null;
  }

  if (!res.ok || data?.return === false) {
    const providerMsg = Array.isArray(data?.message)
      ? data.message.join(', ')
      : (data?.message ?? `HTTP ${res.status}`);
    console.error(`Fast2SMS API error (${res.status}):`, providerMsg);

    const safeDetail =
      typeof providerMsg === 'string' &&
      providerMsg.trim() &&
      !providerMsg.includes(apiKey)
        ? `Fast2SMS error: ${providerMsg.trim()}`
        : 'Could not send OTP right now. Please check the mobile number and try again.';

    throw new AppError(502, 'SMS_SEND_FAILED', safeDetail);
  }
}
