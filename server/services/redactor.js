const CARD_RUN_RE = /(?<!\d)(?:\d[\s-]?){13,19}(?!\d)/g;
const ACCOUNT_RUN_RE = /(?<!\d)(?:\d[\s-]?){9,18}(?!\d)/g;
const NUMERIC_SECRET_RE =
  /(?:\b(?:otp|pin|cvv|mpin|upi\s*pin)\b|(?:ओटीपी|पिन|सीवीवी|एमपिन))\s*(?:is|hai|no\.?|number|था|है|:|=|-)?\s*(?:\d[\d\s-]{1,10}\d|\d{3,10})/gi;
const PASSWORD_SECRET_RE =
  /(?:\b(?:password|passcode)\b|(?:पासवर्ड))\s*(?:is|hai|था|है|:|=|-)?\s*(?!(?:and|or|to|with|for|yesterday|today|number|please|kisi|mat|never)\b)[A-Za-z0-9@#*$!_-]{3,24}/gi;

const INDIAN_MOBILE_RE = /(?:\+?91[\s-]?)?([6-9]\d{9})(?!\d)/;

/**
 * Scrubs card-like digit runs (13-19) and spoken/written OTP, PIN, CVV, MPIN, and password secrets.
 */
export function redactSecrets(input) {
  let text = String(input || '').normalize('NFKC');
  const redactions = new Set();

  text = text.replace(CARD_RUN_RE, () => {
    redactions.add('CARD_DIGITS_SCRUBBED');
    return '[REDACTED_CARD]';
  });

  text = text.replace(NUMERIC_SECRET_RE, () => {
    redactions.add('SECRET_SCRUBBED');
    return '[REDACTED_SECRET]';
  });

  text = text.replace(PASSWORD_SECRET_RE, () => {
    redactions.add('SECRET_SCRUBBED');
    return '[REDACTED_SECRET]';
  });

  return { text: text.replace(/\s+/g, ' ').trim(), redactionsApplied: [...redactions] };
}

/**
 * Scrubs secrets PLUS bank-account-like digit runs (9-18 digits) from free-text fields.
 */
export function redactFreeText(input) {
  const firstPass = redactSecrets(input);
  const redactions = new Set(firstPass.redactionsApplied);

  const text = firstPass.text.replace(ACCOUNT_RUN_RE, () => {
    redactions.add('ACCOUNT_DIGITS_SCRUBBED');
    return '[REDACTED_ACCOUNT]';
  });

  return { text: text.replace(/\s+/g, ' ').trim(), redactionsApplied: [...redactions] };
}

/**
 * Extracts a normalized 10-digit Indian mobile number for the dedicated scammerPhone slot,
 * after stripping any 13-19 digit card numbers and OTP/PIN secrets.
 */
export function normalizeScammerPhone(input) {
  const { text, redactionsApplied } = redactSecrets(input);
  const collapsed = text.replace(/(\d)[\s-]+(?=\d)/g, '$1');
  const match = collapsed.match(INDIAN_MOBILE_RE);
  return {
    phone: match ? match[1] : null,
    redactionsApplied,
  };
}

/**
 * Formats digits with spaces so TTS reads phone numbers slowly and clearly.
 */
export function formatSpokenDigits(phone) {
  return String(phone || '')
    .replace(/\D/g, '')
    .split('')
    .join(' ');
}

/**
 * Normalizes transaction reference availability strictly to Available / Not available.
 * Never retains or returns actual UTR/RRN digits.
 */
export function normalizeTxnRefStatus(input, lang = 'en') {
  const raw = String(input || '').normalize('NFKC').trim().toLowerCase();
  const labels = lang === 'hi'
    ? { yes: 'उपलब्ध', no: 'उपलब्ध नहीं' }
    : { yes: 'Available', no: 'Not available' };

  const negative = /\b(no|not|none|nahi|nahin|dont|don't|unavailable|forgot)\b|(नहीं|नही|उपलब्ध नहीं)/i;
  if (!raw || negative.test(raw)) {
    return labels.no;
  }

  const affirmative = /\b(yes|yeah|yep|available|have|got|haan|ha|ji|utr|rrn|ref|reference)\b|\d{6,}|(हाँ|जी|उपलब्ध)/i;
  return affirmative.test(raw) ? labels.yes : labels.no;
}

/**
 * Applies slot-aware sanitization before storing any Mode B slot in sessionStore.
 */
export function sanitizeModeBSlotValue(slotName, value, lang = 'en') {
  if (slotName === 'hasTxnRef') {
    return { value: normalizeTxnRefStatus(value, lang), redactionsApplied: [] };
  }

  if (slotName === 'scammerPhone') {
    const { phone, redactionsApplied } = normalizeScammerPhone(value);
    if (phone) {
      return { value: phone, redactionsApplied };
    }
    const free = redactFreeText(value);
    return {
      value: free.text,
      redactionsApplied: [...new Set([...redactionsApplied, ...free.redactionsApplied])],
    };
  }

  const free = redactFreeText(value);
  return { value: free.text, redactionsApplied: free.redactionsApplied };
}
