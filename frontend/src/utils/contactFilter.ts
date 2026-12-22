const EMAIL_REGEX =
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi;

const OBFUSCATED_EMAIL_REGEX =
  /[a-zA-Z0-9._%+-]+\s*(?:(?:\[at\]|\(at\))\s*[a-zA-Z0-9.-]+\s*(?:\[dot\]|\(dot\)|\.)\s*[a-zA-Z]{2,}|\bat\b\s+[a-zA-Z0-9-]+(?:\s*(?:\[dot\]|\(dot\)|\bdot\b|\.)\s*)(?:com|in|org|net|io|co|ai|edu|gov|me|app|dev|info|biz|uk|us)\b)/gi;

// Matches phone/mobile numbers containing 10-15 digits (including +91, 0-prefix,
// spaces, dashes, dots, underscores, or parentheses between digits).
// Leaves shorter numbers like dates (2026-12-22), PIN codes (400001), or salaries untouched.
const PHONE_REGEX =
  /(?<![A-Za-z0-9])\+?(?:\d(?:[\s\-()._]{0,2}\d){9,14})(?![A-Za-z0-9])/g;

// Spelled-out numerical words (blocks bypassing phone filters with words like "nine eight seven")
const NUMBER_WORD_REGEX =
  /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fourty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakhs?|crores?|million|billion)\b/gi;

// Restricted terms, social platforms, abusive words, and off-platform meetup phrases
const RESTRICTED_CONTENT_REGEX =
  /\b(?:g[\s\-_.]*mail|sex(?:y|ual)?|money|lov(?:e|er|ing)|f[\s*._-]*(?:u|[*])[\s*._-]*(?:c|[*])[\s*._-]*k(?:ing|ed|er|s)?|fck|whats?[\s\-_]*app|wats[\s\-_]*app|whts[\s\-_]*app|face[\s\-_]*book|fb|insta[\s\-_]*gram|insta|linked[\s\-_]*in|rap(?:e|ed|ing|ist|ists)|meet[\s\-_]*(?:you|u))\b/gi;

export interface ContactFilterResult {
  sanitized: string;
  removedEmail: boolean;
  removedPhone: boolean;
  removedNumberWord: boolean;
  removedRestrictedWord: boolean;
  changed: boolean;
}

export function stripContactInfo(input: string): ContactFilterResult {
  let text = input;
  let removedEmail = false;
  let removedPhone = false;
  let removedNumberWord = false;
  let removedRestrictedWord = false;

  // Up to 3 passes prevents concatenation bypasses like "98765 a@b.com 43210".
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
    const afterNumberWords = afterPhone.replace(NUMBER_WORD_REGEX, () => {
      removedNumberWord = true;
      passChanged = true;
      return ' ';
    });
    const afterRestricted = afterNumberWords.replace(
      RESTRICTED_CONTENT_REGEX,
      () => {
        removedRestrictedWord = true;
        passChanged = true;
        return ' ';
      }
    );

    text = afterRestricted;
    if (!passChanged) break;
  }

  const changed =
    removedEmail ||
    removedPhone ||
    removedNumberWord ||
    removedRestrictedWord;
  if (!changed) {
    return {
      sanitized: input,
      removedEmail: false,
      removedPhone: false,
      removedNumberWord: false,
      removedRestrictedWord: false,
      changed: false,
    };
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
    removedNumberWord,
    removedRestrictedWord,
    changed: true,
  };
}

export function getContactWarningMessage(
  removedPhone: boolean,
  removedEmail: boolean,
  removedNumberWord = false,
  removedRestrictedWord = false
): string {
  const parts: string[] = [];
  if (removedPhone) parts.push('mobile numbers');
  if (removedEmail) parts.push('email addresses');
  if (removedNumberWord) parts.push('number words');
  if (removedRestrictedWord) parts.push('restricted words or social apps');

  if (parts.length === 0) {
    return 'This content is not allowed in chat.';
  }
  const formatted =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  const label = formatted.charAt(0).toUpperCase() + formatted.slice(1);
  return `${label} are not allowed in chat and were removed automatically.`;
}
