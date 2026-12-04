import { extractModeBSlotWithGemini } from './geminiService.js';
import {
  formatSpokenDigits,
  normalizeScammerPhone,
  normalizeTxnRefStatus,
  redactSecrets,
  sanitizeModeBSlotValue,
} from './redactor.js';
import { filterOutputText } from '../safety/safetyFilter.js';

const SLOT_QUESTIONS = {
  whatHappened: {
    en: 'What happened? Please tell me briefly.',
    hi: 'क्या हुआ? संक्षेप में बताएं।',
  },
  channel: {
    en: 'Did they contact you by phone call, WhatsApp, or SMS?',
    hi: 'उन्होंने फोन कॉल, व्हाट्सएप, या एसएमएस से संपर्क किया?',
  },
  paymentMode: {
    en: 'How did you send money: UPI, card, or bank transfer?',
    hi: 'पैसे कैसे भेजे: यूपीआई, कार्ड, या बैंक ट्रांसफर से?',
  },
  approxAmount: {
    en: 'About how much money was lost?',
    hi: 'लगभग कितने रुपये गए?',
  },
  timeAgo: {
    en: 'About how long ago did this happen?',
    hi: 'यह लगभग कितनी देर पहले हुआ?',
  },
  bankName: {
    en: 'Which bank or wallet app did you use?',
    hi: 'आपने किस बैंक या पेमेंट ऐप का इस्तेमाल किया?',
  },
  scammerPhone: {
    en: 'What phone number did the caller use?',
    hi: 'कॉल करने वाले का फोन नंबर क्या था?',
  },
  hasTxnRef: {
    en: 'Do you have a transaction reference number? Say yes or no.',
    hi: 'क्या आपके पास ट्रांजेक्शन रेफरेंस नंबर है? हाँ या नहीं बोलें।',
  },
};

const AMOUNT_RE =
  /(?:rs\.?|inr|₹|rupees?)\s*[\d,]+(?:\.\d+)?|[\d,]+\s*(?:rupees?|rs\.?|lakh|lakhs|thousand|k|रुपये|रुपए|हज़ार|हजार|लाख)\b/i;

export function getModeBQuestion(slotName, lang = 'en') {
  const entry = SLOT_QUESTIONS[slotName];
  if (!entry) return '';
  return entry[lang === 'hi' ? 'hi' : 'en'];
}

export function getSkippedSlotValue(slotName, lang = 'en') {
  if (slotName === 'hasTxnRef') {
    return lang === 'hi' ? 'उपलब्ध नहीं' : 'Not available';
  }
  return lang === 'hi' ? 'नहीं बताया' : 'Not provided';
}

/**
 * Tier 1 deterministic regex/keyword slot extraction before calling Gemini.
 */
export function extractSlotDeterministically(slotName, transcript, lang = 'en') {
  const raw = String(transcript || '').normalize('NFKC').trim();
  if (!raw) return null;

  if (slotName === 'channel') {
    if (/\bwhatsapp\b|(व्हाट्सएप|वाट्सएप)/i.test(raw)) return 'WhatsApp';
    if (/\b(sms|text message|message)\b|(एसएमएस|मैसेज)/i.test(raw)) return 'SMS';
    if (/\b(call|phone|voice|video call)\b|(कॉल|फोन)/i.test(raw)) {
      return lang === 'hi' ? 'फोन कॉल' : 'Phone call';
    }
    return null;
  }

  if (slotName === 'paymentMode') {
    if (/\b(upi|gpay|google pay|phonepe|paytm|bhim)\b|(यूपीआई|फोनपे|पेटीएम|गूगल पे)/i.test(raw)) return 'UPI';
    if (/\b(card|debit|credit|visa|mastercard|rupay)\b|(कार्ड|डेबिट|क्रेडिट)/i.test(raw)) {
      return lang === 'hi' ? 'कार्ड' : 'Card';
    }
    if (/\b(transfer|neft|imps|rtgs|net\s*banking|bank transfer)\b|(बैंक ट्रांसफर|खाते से)/i.test(raw)) {
      return lang === 'hi' ? 'बैंक ट्रांसफर' : 'Bank transfer';
    }
    return null;
  }

  if (slotName === 'approxAmount') {
    const { text } = redactSecrets(raw);
    const match = text.match(AMOUNT_RE);
    return match ? match[0].trim() : null;
  }

  if (slotName === 'scammerPhone') {
    const { phone } = normalizeScammerPhone(raw);
    return phone;
  }

  if (slotName === 'hasTxnRef') {
    return normalizeTxnRefStatus(raw, lang);
  }

  return null;
}

/**
 * Tier 1 deterministic -> Tier 2 constrained Gemini extractor -> redactor.js sanitization.
 */
export async function resolveModeBSlotValue(
  slotName,
  transcript,
  lang = 'en',
  geminiExtractorFn = extractModeBSlotWithGemini,
) {
  let candidate = extractSlotDeterministically(slotName, transcript, lang);

  if (!candidate && transcript && geminiExtractorFn) {
    try {
      const extracted = await geminiExtractorFn({ slotName, transcript });
      if (extracted?.value) {
        candidate = extracted.value;
      }
    } catch {
      // Fall back to sanitized raw transcript when Gemini fails
    }
  }

  if (!candidate) {
    candidate = transcript || getSkippedSlotValue(slotName, lang);
  }

  return sanitizeModeBSlotValue(slotName, candidate, lang);
}

export function buildPhoneReadBackPrompt(candidatePhone, lang = 'en') {
  const spokenDigits = formatSpokenDigits(candidatePhone);
  const spokenText =
    lang === 'hi'
      ? `मैंने ${spokenDigits} सुना। क्या यह सही है? हाँ बोलें, या फिर से बताएं दबाएं।`
      : `I heard ${spokenDigits}. Is that right? Say yes, or tap re-enter.`;

  return { spokenDigits, spokenText };
}

export function parsePhoneConfirmationIntent(transcript) {
  const raw = String(transcript || '').normalize('NFKC').trim();
  if (!raw) return null;
  if (/\b(no|nope|wrong|incorrect|re-?enter|nahi|nahin|galat)\b|(नहीं|नही|गलत)/i.test(raw)) {
    return false;
  }
  if (/\b(yes|yeah|yep|correct|right|ok|okay|haan|ha|ji|sahi)\b|(हाँ|हां|जी|सही)/i.test(raw)) {
    return true;
  }
  return null;
}

/**
 * Builds deterministic labelled 1930 report summary without free-form LLM rewriting.
 */
export function buildModeBSummary(slots, redactionsApplied = [], lang = 'en') {
  const safeSlots = {
    whatHappened: slots.whatHappened || getSkippedSlotValue('whatHappened', lang),
    channel: slots.channel || getSkippedSlotValue('channel', lang),
    paymentMode: slots.paymentMode || getSkippedSlotValue('paymentMode', lang),
    approxAmount: slots.approxAmount || getSkippedSlotValue('approxAmount', lang),
    timeAgo: slots.timeAgo || getSkippedSlotValue('timeAgo', lang),
    bankName: slots.bankName || getSkippedSlotValue('bankName', lang),
    scammerPhone: slots.scammerPhone || getSkippedSlotValue('scammerPhone', lang),
    hasTxnRef: normalizeTxnRefStatus(slots.hasTxnRef, lang),
  };

  const lines =
    lang === 'hi'
      ? [
          'साइबर अपराध रिपोर्ट सारांश',
          'हेल्पलाइन: 1930 | पोर्टल: cybercrime.gov.in',
          `घटना: ${safeSlots.whatHappened}`,
          `माध्यम: ${safeSlots.channel}`,
          `भुगतान तरीका: ${safeSlots.paymentMode}`,
          `अनुमानित राशि: ${safeSlots.approxAmount}`,
          `कब हुआ: ${safeSlots.timeAgo}`,
          `बैंक/ऐप: ${safeSlots.bankName}`,
          `ठग का नंबर: ${safeSlots.scammerPhone}`,
          `ट्रांजेक्शन रेफरेंस: ${safeSlots.hasTxnRef}`,
        ]
      : [
          'Cybercrime Report Summary',
          'Helpline: 1930 | Portal: cybercrime.gov.in',
          `Incident: ${safeSlots.whatHappened}`,
          `Channel: ${safeSlots.channel}`,
          `Payment: ${safeSlots.paymentMode}`,
          `Amount: ${safeSlots.approxAmount}`,
          `Time: ${safeSlots.timeAgo}`,
          `Bank: ${safeSlots.bankName}`,
          `Caller Number: ${safeSlots.scammerPhone}`,
          `Transaction Reference: ${safeSlots.hasTxnRef}`,
        ];

  const rawPlainText = lines.join('\n');
  const allowedPhones =
    safeSlots.scammerPhone && /^\d{10}$/.test(safeSlots.scammerPhone) ? [safeSlots.scammerPhone] : [];
  const safetyCheck = filterOutputText(rawPlainText, { lang, allowedPhoneNumbers: allowedPhones });
  const plainText = safetyCheck.allowed ? rawPlainText : safetyCheck.safeText;

  const spokenSummary =
    lang === 'hi'
      ? 'आपका सारांश तैयार है। अभी 1930 पर कॉल करें या cybercrime dot gov dot in पर शिकायत करें।'
      : 'Your summary is ready. Call 1930 now or report at cybercrime dot gov dot in.';

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(plainText)}`;

  return {
    plainText,
    whatsappUrl,
    redactionsApplied,
    spokenSummary,
  };
}
