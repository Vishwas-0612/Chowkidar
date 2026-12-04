const SIGNAL_RULES = [
  { id: 'DIGITAL_ARREST', category: 'authority_threat', pattern: /\b(digital arrest|cyber police|cbi|ncb|arrest warrant|crime branch)\b|(डिजिटल अरेस्ट|साइबर पुलिस|गिरफ्तारी वारंट)/i },
  { id: 'KYC_THREAT', category: 'account_block', pattern: /\b(kyc|account block|sim block|pan update|electricity cut)\b|(केवाईसी|खाता बंद|सिम बंद|बिजली कट)/i },
  { id: 'COURIER_CUSTOMS', category: 'parcel_scam', pattern: /\b(customs|fedex|dhl|parcel held|drugs in parcel|courier fee)\b|(कस्टम्स|पार्सल|कूरियर)/i },
  { id: 'URGENCY', category: 'time_pressure', pattern: /\b(urgent|immediately|right now|within \d+ minutes|tonight|today only)\b|(तुरंत|अभी|वरना|मिनट में)/i },
  { id: 'REMOTE_APP', category: 'remote_control', pattern: /\b(anydesk|teamviewer|quicksupport|screen share|apk)\b|(एनीडेस्क|स्क्रीन शेयर|ऐप डाउनलोड)/i },
];

const SHORTENER_DOMAINS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'rb.gy', 'is.gd', 'cutt.ly', 'ow.ly']);
const ODD_TLDS = new Set(['.xyz', '.top', '.click', '.tk', '.vip', '.buzz', '.loan', '.work']);
const URL_CANDIDATE_RE = /(?:https?:\/\/|www\.)[^\s]+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/gi;

/**
 * Pure heuristic URL analyzer. NEVER performs network requests or DNS lookups.
 */
export function inspectUrlsHeuristically(text) {
  const matches = String(text || '').match(URL_CANDIDATE_RE) || [];
  const findings = [];

  for (const raw of matches) {
    const cleaned = raw.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0];
    if (SHORTENER_DOMAINS.has(cleaned)) {
      findings.push({ id: 'SHORTENED_URL', category: 'link_heuristic', matched: cleaned });
      continue;
    }
    if (cleaned.startsWith('xn--') || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(cleaned)) {
      findings.push({ id: 'OBFUSCATED_HOST', category: 'link_heuristic', matched: cleaned });
      continue;
    }
    for (const tld of ODD_TLDS) {
      if (cleaned.endsWith(tld)) {
        findings.push({ id: 'SUSPICIOUS_TLD', category: 'link_heuristic', matched: cleaned });
        break;
      }
    }
    if (/\b(sbi|hdfc|icici|axis|paytm|phonepe|gpay|epfo|rbi)\b/i.test(cleaned) && !cleaned.endsWith('.gov.in')) {
      findings.push({ id: 'BRAND_LOOKALIKE_DOMAIN', category: 'link_heuristic', matched: cleaned });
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
