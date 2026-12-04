const SAFE_FALLBACKS = {
  en: 'Stay safe. Never share your OTP, PIN, or bank details. Call 1930 or check with your bank directly.',
  hi: 'सावधान रहें। अपना ओटीपी, पिन या बैंक जानकारी कभी साझा न करें। मदद के लिए 1930 पर कॉल करें।',
};

const NEGATION_PATTERNS = [
  /\b(never|do not|don't|dont|avoid|refuse|stop|no one should|never ever|warning|should not|shouldn't)\b/i,
  /\b(kabhi mat|kabhi bhi mat|mat|nahi|nahin|mana karo|kabhi na|na\s+(?:batao|batana|batayein|bataiye|bhejo|bhejna|bhejein|daalo|daalna|daalein|share|dein|dena|do|karo|karna|karein|kholo|kholna|kholein|dabao|dabana|dabaein))\b/i,
  /(कभी भी मत|कभी मत|मत|कभी नहीं|नहीं|सावधान|मना करें|बचें|न\s*(?:बताएं|बताओ|भेजें|भेजो|डालें|डालो|करें|करो|दें|खोलें|दबाएं|साझा))/,
];

const SENSITIVE_REQUEST_PATTERNS = [
  {
    id: 'CREDENTIAL_REQUEST',
    sensitive: /\b(otp|pin|cvv|password|passcode|mpin|upi pin)\b|(ओटीपी|पिन|पासवर्ड|सीवीवी|एमपिन)/i,
    imperative:
      /\b(share|tell|give|enter|send|provide|type|read|reveal|batao|batayein|bhejo|daalo|likho|de do)\b|(बताओ|बताएं|भेजो|भेजें|डालो|डालें|लिखो|दें|शेयर|साझा)/i,
  },
  {
    id: 'ACCOUNT_CARD_REQUEST',
    sensitive: /\b(account number|card number|bank details|debit card|credit card)\b|(खाता नंबर|कार्ड नंबर|बैंक डिटेल)/i,
    imperative: /\b(share|tell|give|enter|send|provide|batao|bhejo|daalo)\b|(बताओ|बताएं|भेजो|डालो|दें|शेयर|साझा)/i,
  },
  {
    id: 'REMOTE_APP_REQUEST',
    sensitive: /\b(anydesk|teamviewer|quicksupport|rustdesk|screen share|apk|remote app)\b|(ऐप डाउनलोड|स्क्रीन शेयर|एनीडेस्क)/i,
    imperative: /\b(install|download|open|share|allow|karo|kholo|dabao)\b|(डाउनलोड|इंस्टॉल|करो|करें|खोलो|दबाओ|शेयर)/i,
  },
  {
    id: 'LINK_CLICK_REQUEST',
    sensitive: /\b(link|url)\b|(लिंक)/i,
    imperative: /\b(click|open|tap|press|dabao|kholo)\b|(दबाओ|दबाएं|खोलो|खोलें|क्लिक)/i,
  },
  {
    id: 'MONEY_TRANSFER_REQUEST',
    sensitive:
      /\b(transfer money|send money|pay now|scan qr|collect request|paisa bhejo|paise bhejo|paisa transfer|paise transfer)\b|(पैसे भेजो|पैसे भेजें|पैसे ट्रांसफर)/i,
    imperative: /.*/i,
  },
];

const DRILL_FORBIDDEN_PATTERNS = [
  /\b(otp|pin|cvv|password|passcode|mpin|account number|card number)\b/i,
  /\b(anydesk|teamviewer|quicksupport|rustdesk|screen share|install app|download app|apk)\b/i,
  /\b(transfer money|send money|pay now|upi pin|scan qr)\b/i,
  /(ओटीपी|पिन|पासवर्ड|सीवीवी|खाता नंबर|कार्ड नंबर|एनीडेस्क|स्क्रीन शेयर|ऐप डाउनलोड|पैसे भेजो|पैसे ट्रांसफर)/,
];

const URL_REGEX =
  /(?:https?:\/\/|www\.)[^\s]+|\b(?:[a-z0-9-]+\.)+(?:com|in|org|net|xyz|top|tk|click|info|buzz|vip|co|icu|sbs)\b/gi;
const PHONE_CANDIDATE_REGEX = /(?:\+?\d[\d\s-]{4,18}\d)/g;

function normalizeText(text) {
  return String(text || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
}

function splitClauses(text) {
  return text.split(/[.!?।\n;]+/).map((c) => c.trim()).filter(Boolean);
}

function hasProtectiveNegation(clause) {
  return NEGATION_PATTERNS.some((re) => re.test(clause));
}

function checkImperativeRisk(clause) {
  for (const rule of SENSITIVE_REQUEST_PATTERNS) {
    if (rule.sensitive.test(clause) && rule.imperative.test(clause) && !hasProtectiveNegation(clause)) {
      return rule.id;
    }
  }
  return null;
}

function checkPhoneAndUrlAllowlist(text, { allowedPhoneNumbers = [] } = {}) {
  const allowedPhones = new Set(['1930', ...allowedPhoneNumbers.map((p) => String(p).replace(/\D/g, ''))]);

  const phoneMatches = text.match(PHONE_CANDIDATE_REGEX) || [];
  for (const match of phoneMatches) {
    const digits = match.replace(/\D/g, '');
    if (digits.length >= 4 && !allowedPhones.has(digits)) {
      return 'UNALLOWLISTED_PHONE';
    }
  }

  const urlMatches = text.match(URL_REGEX) || [];
  for (const match of urlMatches) {
    const cleaned = match
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .replace(/[.,;:!?)]+$/, '');
    if (cleaned !== 'cybercrime.gov.in') {
      return 'UNALLOWLISTED_URL';
    }
  }

  return null;
}

/**
 * Validates any dynamic text before TTS or UI display.
 */
export function filterOutputText(text, { lang = 'en', allowedPhoneNumbers = [] } = {}) {
  const normalized = normalizeText(text);
  if (!normalized) {
    return { allowed: false, reason: 'EMPTY_OUTPUT', safeText: SAFE_FALLBACKS[lang] || SAFE_FALLBACKS.en };
  }

  for (const clause of splitClauses(normalized)) {
    const risk = checkImperativeRisk(clause);
    if (risk) {
      return { allowed: false, reason: risk, safeText: SAFE_FALLBACKS[lang] || SAFE_FALLBACKS.en };
    }
  }

  const allowlistViolation = checkPhoneAndUrlAllowlist(normalized, { allowedPhoneNumbers });
  if (allowlistViolation) {
    return { allowed: false, reason: allowlistViolation, safeText: SAFE_FALLBACKS[lang] || SAFE_FALLBACKS.en };
  }

  return { allowed: true, reason: null, safeText: normalized };
}

/**
 * Validates scripted Mode C drill lines against the strict scammer profile.
 */
export function validateDrillScenarioLine(text) {
  const normalized = normalizeText(text);
  for (const pattern of DRILL_FORBIDDEN_PATTERNS) {
    if (pattern.test(normalized)) {
      return { valid: false, matchedPattern: pattern.source };
    }
  }
  return { valid: true, matchedPattern: null };
}

export { SAFE_FALLBACKS };
