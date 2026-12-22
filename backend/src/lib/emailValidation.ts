const EMAIL_SYNTAX_RE = /^[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24})$/i;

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
      message: 'Please enter a valid email address.',
    };
  }

  const domain = match[1].toLowerCase();
  if (domain.includes('..') || domain.startsWith('-') || domain.endsWith('-')) {
    return {
      valid: false,
      domain,
      message: 'Please enter a valid email domain.',
    };
  }

  return { valid: true, domain };
}
