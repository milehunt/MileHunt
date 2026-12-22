const EMAIL_REGEX =
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi;

const OBFUSCATED_EMAIL_REGEX =
  /[a-zA-Z0-9._%+-]+\s*(?:(?:\[at\]|\(at\))\s*[a-zA-Z0-9.-]+\s*(?:\[dot\]|\(dot\)|\.)\s*[a-zA-Z]{2,}|\bat\b\s+[a-zA-Z0-9-]+(?:\s*(?:\[dot\]|\(dot\)|\bdot\b|\.)\s*)(?:com|in|org|net|io|co|ai|edu|gov|me|app|dev|info|biz|uk|us)\b)/gi;

// Matches phone/mobile numbers containing 10-15 digits (including +91, 0-prefix,
// spaces, dashes, dots, underscores, or parentheses between digits).
// Leaves shorter numbers like dates (2026-12-22), PIN codes (400001), or salaries untouched.
const PHONE_REGEX =
  /(?<![A-Za-z0-9])\+?(?:\d(?:[\s\-()._]{0,2}\d){9,14})(?![A-Za-z0-9])/g;

export interface ContactFilterResult {
  sanitized: string;
  removedEmail: boolean;
  removedPhone: boolean;
  changed: boolean;
}

export function stripContactInfo(input: string): ContactFilterResult {
  let text = input;
  let removedEmail = false;
  let removedPhone = false;

  // Up to 3 passes prevents concatenation bypasses like "98765a@b.com43210".
  for (let pass = 0; pass < 3; pass += 1) {
    let passChanged = false;

    const afterStdEmail = text.replace(EMAIL_REGEX, () => {
      removedEmail = true;
      passChanged = true;
      return ' ';
    });
    const afterObfEmail = afterStdEmail
      .replace(OBFUSCATED_EMAIL_REGEX, () => {
        removedEmail = true;
        passChanged = true;
        return ' ';
      })
      .replace(/[ \t]{2,}/g, ' ');
    const afterPhone = afterObfEmail.replace(PHONE_REGEX, (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        return match;
      }
      removedPhone = true;
      passChanged = true;
      return ' ';
    });

    text = afterPhone;
    if (!passChanged) break;
  }

  const changed = removedEmail || removedPhone;
  if (!changed) {
    return { sanitized: input, removedEmail: false, removedPhone: false, changed: false };
  }

  const sanitized = text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/^ +/, '');

  return {
    sanitized,
    removedEmail,
    removedPhone,
    changed: true,
  };
}

export function getContactWarningMessage(
  removedPhone: boolean,
  removedEmail: boolean
): string {
  if (removedPhone && removedEmail) {
    return 'Mobile numbers and email addresses cannot be shared in chat and were removed automatically.';
  }
  if (removedPhone) {
    return 'Mobile numbers cannot be shared in chat and were removed automatically.';
  }
  if (removedEmail) {
    return 'Email addresses cannot be shared in chat and were removed automatically.';
  }
  return 'Mobile numbers and email addresses cannot be shared in chat.';
}
