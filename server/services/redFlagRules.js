const SIGNAL_RULES = [
  {
    id: 'DIGITAL_ARREST',
    category: 'authority_threat',
    pattern:
      /\b(digital arrest|cyber police|crime branch|cbi|ncb|narcotics|arrest warrant|money laundering|skype check)\b|(डिजिटल अरेस्ट|साइबर पुलिस|क्राइम ब्रांच|गिरफ्तारी वारंट)/i,
  },
  {
    id: 'KYC_THREAT',
    category: 'account_block',
    pattern:
      /\b(kyc|re-?kyc|pan update|aadhaar update|account block|account freeze|account suspend|sim block|electricity cut|power cut)\b|(केवाईसी|खाता बंद|सिम बंद|बिजली कट)/i,
  },
  {
    id: 'COURIER_CUSTOMS',
    category: 'parcel_scam',
    pattern:
      /\b(customs|fedex|dhl|bluedart|parcel held|illegal parcel|drugs in parcel|courier fee)\b|(कस्टम्स|पार्सल|कूरियर)/i,
  },
  {
    id: 'URGENCY',
    category: 'time_pressure',
    pattern:
      /\b(urgent(?:ly)?|immediate(?:ly)?|right now|within \d+ minutes|tonight|today only|last chance|hurry|jaldi|abhi ke abhi|turant)\b|(तुरंत|अभी|आज ही|वरना|मिनट में)/i,
  },
  {
    id: 'SECRECY_OR_ISOLATION',
    category: 'isolation',
    pattern:
      /\b(do not tell anyone|don't tell family|keep secret|stay on the line|do not cut the call|kisi ko mat batana|phone mat kaatna)\b|(किसी को मत बताना|फोन मत काटना|गुप्त रखें)/i,
  },
  {
    id: 'CREDENTIAL_OR_FEE_ASK',
    category: 'credential_or_money',
    pattern:
      /\b(share otp|tell otp|otp batao|pin daalo|upi pin|enter pin|pay fee|processing fee|scan qr|collect request|paisa bhejo)\b|(ओटीपी बताओ|पिन डालो|क्यूआर स्कैन|पैसे भेजो)/i,
  },
  {
    id: 'REMOTE_APP',
    category: 'remote_control',
    pattern:
      /\b(anydesk|teamviewer|quicksupport|rustdesk|screen share|install apk|download app)\b|(एनीडेस्क|स्क्रीन शेयर|ऐप डाउनलोड)/i,
  },
];

const SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'rb.gy',
  'is.gd',
  'cutt.ly',
  'ow.ly',
  'goo.gl',
  'shorturl.at',
  'rebrand.ly',
]);

const ODD_TLDS = new Set(['.xyz', '.top', '.click', '.tk', '.vip', '.buzz', '.loan', '.work', '.icu', '.cfd', '.sbs']);
const OFFICIAL_BANK_HOSTS = new Set([
  'cybercrime.gov.in',
  'sbi.co.in',
  'onlinesbi.sbi',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'kotak.com',
  'npci.org.in',
  'rbi.org.in',
  'indiapost.gov.in',
]);

const URL_CANDIDATE_RE = /(?:https?:\/\/|www\.)[^\s]+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/gi;
const HELP_QUERY_RE =
  /\b(what do i do|what should i do|how do i|my account is blocked|my upi is not working|forgot my pin|kya karu|kya karoon)\b|(क्या करूँ|क्या करूं|मेरा खाता बंद|काम नहीं कर रहा|पिन भूल)/i;
const THIRD_PARTY_CLAIM_RE =
  /\b(someone called|caller|sms|message|whatsapp|link|sent me|asked me|told me|received)\b|(फोन आया|कॉल आया|मैसेज आया|लिंक आया|बोला|भेजा)/i;

function extractHost(rawUrl) {
  return rawUrl
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#]/)[0]
    .replace(/[.,;:!?)]+$/, '');
}

/**
 * Pure heuristic URL analyzer. NEVER performs network requests or DNS lookups.
 */
export function inspectUrlsHeuristically(text) {
  const matches = String(text || '').match(URL_CANDIDATE_RE) || [];
  const findings = [];

  for (const raw of matches) {
    const host = extractHost(raw);
    if (!host) continue;

    if (OFFICIAL_BANK_HOSTS.has(host) || host.endsWith('.gov.in') || host.endsWith('.nic.in')) {
      continue;
    }

    if (SHORTENER_DOMAINS.has(host)) {
      findings.push({ id: 'SHORTENED_URL', category: 'link_heuristic', matched: host });
      continue;
    }
    if (host.startsWith('xn--') || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
      findings.push({ id: 'OBFUSCATED_HOST', category: 'link_heuristic', matched: host });
      continue;
    }
    for (const tld of ODD_TLDS) {
      if (host.endsWith(tld)) {
        findings.push({ id: 'SUSPICIOUS_TLD', category: 'link_heuristic', matched: host });
        break;
      }
    }
    if (/\b(sbi|hdfc|icici|axis|kotak|pnb|paytm|phonepe|gpay|bhim|npci|epfo|rbi|trai|fedex|dhl)\b/i.test(host)) {
      findings.push({ id: 'BRAND_LOOKALIKE_DOMAIN', category: 'link_heuristic', matched: host });
    }
  }

  return findings;
}

/**
 * Extracts advisory scam signals from Devanagari, Hinglish, or English text.
 * Never sets a final verdict on its own.
 */
export function extractRedFlagSignals(text) {
  const input = String(text || '').normalize('NFKC');
  const signals = [];

  for (const rule of SIGNAL_RULES) {
    const match = input.match(rule.pattern);
    if (match) {
      signals.push({ id: rule.id, category: rule.category, matched: match[0] });
    }
  }

  return [...signals, ...inspectUrlsHeuristically(input)];
}

const HELP_DISQUALIFYING_SIGNALS = new Set([
  'DIGITAL_ARREST',
  'COURIER_CUSTOMS',
  'REMOTE_APP',
  'CREDENTIAL_OR_FEE_ASK',
  'SHORTENED_URL',
  'SUSPICIOUS_TLD',
  'OBFUSCATED_HOST',
  'BRAND_LOOKALIKE_DOMAIN',
]);

/**
 * Advisory detector for help-seeking queries with no third-party message/call/link to inspect.
 */
export function isHelpOnlyQueryHint(text) {
  const input = String(text || '').normalize('NFKC');
  const signals = extractRedFlagSignals(input);
  if (signals.some((s) => HELP_DISQUALIFYING_SIGNALS.has(s.id))) return false;
  return HELP_QUERY_RE.test(input) && !THIRD_PARTY_CLAIM_RE.test(input);
}
