const FREE_OR_DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
  // Major personal / free email providers
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.in',
  'yahoo.co.in',
  'yahoo.co.uk',
  'ymail.com',
  'rocketmail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
  'rediffmail.com',
  'mail.com',
  'zoho.com',
  'zohomail.in',
  'zohomail.com',
  'gmx.com',
  'gmx.net',
  'fastmail.com',
  'tutanota.com',
  'yandex.com',
  'yandex.ru',
  'inbox.com',
  // Common disposable / temporary mail domains
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  'guerrillamail.com',
  'guerrillamail.net',
  'guerrillamail.org',
  '10minutemail.com',
  '10minutemail.net',
  'yopmail.com',
  'trashmail.com',
  'trashmail.net',
  'sharklasers.com',
  'getnada.com',
  'dispostable.com',
  'fakeinbox.com',
  'maildrop.cc',
  'throwawaymail.com',
  'mohmal.com',
  'emailondeck.com',
  'mintemail.com',
]);

const EMAIL_SYNTAX_RE = /^[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24})$/i;

export const PERSONAL_EMAIL_ERROR_MESSAGE =
  'Please enter your official company email address. Personal email providers are not allowed for recruiter accounts.';

export function extractEmailDomain(email: string): string {
  const parts = email.trim().toLowerCase().split('@');
  return parts.length === 2 ? parts[1] : '';
}

export function validateCompanyEmail(email: string): {
  valid: boolean;
  domain: string;
  message?: string;
} {
  const normalized = email.trim().toLowerCase();
  const match = EMAIL_SYNTAX_RE.exec(normalized);
  if (!match) {
    return {
      valid: false,
      domain: extractEmailDomain(normalized),
      message: 'Please enter a valid company email address (e.g., you@company.com).',
    };
  }

  const domain = match[1].toLowerCase();
  if (domain.includes('..') || domain.startsWith('-') || domain.endsWith('-')) {
    return {
      valid: false,
      domain,
      message: 'Please enter a valid company email domain.',
    };
  }

  if (FREE_OR_DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return {
      valid: false,
      domain,
      message: PERSONAL_EMAIL_ERROR_MESSAGE,
    };
  }

  return { valid: true, domain };
}
