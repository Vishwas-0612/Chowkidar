export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

let mockModeATurn = 0;
let mockModeBTurn = 0;

function appendVoiceFields(formData, { sessionId, lang, audioBlob, audioMimeType, transcriptFallback }) {
  if (sessionId) formData.append('sessionId', sessionId);
  formData.append('lang', lang || 'en');
  if (audioBlob) {
    const ext = (audioMimeType || '').includes('mp4') ? 'm4a' : 'webm';
    formData.append('audio', audioBlob, `recording.${ext}`);
  }
  if (audioMimeType) formData.append('audioMimeType', audioMimeType);
  if (transcriptFallback) formData.append('transcriptFallback', transcriptFallback);
}

export async function checkHealth() {
  if (USE_MOCK) {
    return { ok: true, mock: true };
  }
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export async function sendVoicePing({ audioBlob, audioMimeType, lang, transcriptFallback }) {
  if (USE_MOCK) {
    return {
      transcript: transcriptFallback || 'hello',
      spokenText:
        lang === 'hi'
          ? 'नमस्ते, आवाज़ बिल्कुल साफ आ रही है।'
          : 'Hello! Your microphone and speaker are working.',
      audioBase64: null,
      ttsFallback: true,
    };
  }
  const formData = new FormData();
  appendVoiceFields(formData, { lang, audioBlob, audioMimeType, transcriptFallback });
  const res = await fetch('/api/voice-ping', { method: 'POST', body: formData });
  if (!res.ok) throw new Error('Voice ping failed');
  return res.json();
}

export async function sendModeATurn({
  sessionId,
  lang,
  audioBlob,
  audioMimeType,
  imageFile,
  transcriptFallback,
}) {
  if (USE_MOCK) {
    const text = (transcriptFallback || '').toLowerCase();
    if (text.includes('blocked') && text.includes('what do i do')) {
      return {
        sessionId: 'mock-mode-a-help',
        phase: 'FINAL_VERDICT',
        turnCount: 0,
        maxClarifyingQuestions: 2,
        detectedLanguage: lang || 'en',
        userTranscript: transcriptFallback,
        advisorySignals: [],
        verdict: 'HELP',
        spokenText: 'Stay calm. Call the official customer number on the back of your bank card.',
        reason: 'Your bank can verify and unfreeze your account safely.',
        nextStep: 'Call the number on the back of your bank card or visit your branch.',
        audioBase64: null,
        ttsFallback: true,
        safetyAdjusted: false,
      };
    }

    if (!sessionId || mockModeATurn === 0) {
      mockModeATurn = 1;
      return {
        sessionId: 'mock-mode-a-1',
        phase: 'CLARIFY',
        turnCount: 1,
        maxClarifyingQuestions: 2,
        detectedLanguage: lang || 'en',
        userTranscript: transcriptFallback || 'Someone called saying my bank KYC will close tonight.',
        advisorySignals: [{ id: 'KYC_THREAT', category: 'account_block', matched: 'KYC' }],
        verdict: null,
        spokenText: 'Did they ask you to install an app or click a link?',
        reason: null,
        nextStep: null,
        audioBase64: null,
        ttsFallback: true,
        safetyAdjusted: false,
      };
    }

    mockModeATurn = 0;
    return {
      sessionId: 'mock-mode-a-1',
      phase: 'FINAL_VERDICT',
      turnCount: 2,
      maxClarifyingQuestions: 2,
      detectedLanguage: lang || 'en',
      userTranscript: transcriptFallback || 'Yes, they sent a short link to update KYC.',
      advisorySignals: [{ id: 'SHORTENED_URL', category: 'link_heuristic', matched: 'bit.ly' }],
      verdict: 'SCAM',
      spokenText: 'This is a scam. Banks never threaten block via short links. Hang up and delete it.',
      reason: 'Banks never ask for KYC through short links.',
      nextStep: 'Hang up now and call your bank using the number on your card.',
      audioBase64: null,
      ttsFallback: true,
      safetyAdjusted: false,
    };
  }

  const formData = new FormData();
  appendVoiceFields(formData, { sessionId, lang, audioBlob, audioMimeType, transcriptFallback });
  if (imageFile) {
    formData.append('image', imageFile);
  }
  const res = await fetch('/api/mode-a/turn', { method: 'POST', body: formData });
  if (!res.ok) throw new Error('Mode A request failed');
  return res.json();
}

export async function sendModeBTurn({
  sessionId,
  lang,
  audioBlob,
  audioMimeType,
  transcriptFallback,
  skipSlot = false,
  phoneConfirmed,
}) {
  if (USE_MOCK) {
    if (phoneConfirmed === 'true') {
      mockModeBTurn = 0;
      return {
        sessionId: 'mock-mode-b-1',
        status: 'COMPLETE',
        currentSlot: null,
        completedCount: 8,
        totalSlots: 8,
        slots: {
          whatHappened: 'Fake KYC call',
          channel: 'Phone call',
          paymentMode: 'UPI',
          approxAmount: 'Rs 5,000',
          timeAgo: '10 minutes ago',
          bankName: 'State Bank',
          scammerPhone: '9999900000',
          hasTxnRef: 'Available',
        },
        spokenText: 'Your summary is ready. Call 1930 or report on cybercrime dot gov dot in.',
        audioBase64: null,
        ttsFallback: true,
        summary: {
          plainText:
            'Cybercrime Report Summary\nHelpline: 1930 | Portal: cybercrime.gov.in\nIncident: Fake KYC call\nChannel: Phone call\nPayment: UPI\nAmount: Rs 5,000\nTime: 10 minutes ago\nBank: State Bank\nCaller Number: 9999900000\nTransaction Reference: Available',
          whatsappUrl:
            'https://wa.me/?text=Cybercrime%20Report%20Summary%20-%20Call%201930%20or%20visit%20cybercrime.gov.in',
          redactionsApplied: [],
          spokenSummary: 'Your summary is ready. Call 1930 or report on cybercrime dot gov dot in.',
        },
      };
    }

    if (mockModeBTurn === 0 || phoneConfirmed === 'false') {
      mockModeBTurn = 1;
      return {
        sessionId: 'mock-mode-b-1',
        status: 'COLLECTING',
        currentSlot: 'scammerPhone',
        completedCount: 6,
        totalSlots: 8,
        slots: {
          whatHappened: 'Fake KYC call',
          channel: 'Phone call',
          paymentMode: 'UPI',
          approxAmount: 'Rs 5,000',
          timeAgo: '10 minutes ago',
          bankName: 'State Bank',
          scammerPhone: null,
          hasTxnRef: null,
        },
        spokenText: 'What phone number did the caller use?',
        audioBase64: null,
        ttsFallback: true,
        summary: null,
      };
    }

    return {
      sessionId: 'mock-mode-b-1',
      status: 'CONFIRM_SCAMMER_PHONE',
      currentSlot: 'scammerPhone',
      candidatePhone: '9999900000',
      spokenDigits: '9 9 9 9 9 0 0 0 0 0',
      spokenText: 'I heard 9 9 9 9 9 0 0 0 0 0. Is that right? Say yes, or tap re-enter.',
      audioBase64: null,
      ttsFallback: true,
      summary: null,
    };
  }

  const formData = new FormData();
  appendVoiceFields(formData, { sessionId, lang, audioBlob, audioMimeType, transcriptFallback });
  if (skipSlot) formData.append('skipSlot', 'true');
  if (phoneConfirmed !== undefined && phoneConfirmed !== null) {
    formData.append('phoneConfirmed', String(phoneConfirmed));
  }
  const res = await fetch('/api/mode-b/turn', { method: 'POST', body: formData });
  if (!res.ok) throw new Error('Mode B request failed');
  return res.json();
}

export async function startModeC({ lang, scenarioId }) {
  if (USE_MOCK) {
    return {
      sessionId: 'mock-mode-c-1',
      isPracticeDrill: true,
      bannerLabel: 'Practice Drill',
      scenarioId: scenarioId || 'DIGITAL_ARREST',
      turnIndex: 0,
      totalTurns: 3,
      warningTag: 'FAKE_AUTHORITY',
      spokenText:
        'Practice Drill starting. Caller: This is Crime Branch Inspector Sharma. Your ID was used in a serious case.',
      audioBase64: null,
      ttsFallback: true,
    };
  }

  const res = await fetch('/api/mode-c/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lang: lang || 'en', scenarioId }),
  });
  if (!res.ok) throw new Error('Mode C start failed');
  return res.json();
}

export async function sendModeCTurn({ sessionId, lang, audioBlob, audioMimeType, transcriptFallback }) {
  if (USE_MOCK) {
    return {
      sessionId: 'mock-mode-c-1',
      isPracticeDrill: true,
      status: 'DEBRIEF',
      lastClassification: 'REFUSED',
      lastWarningTag: 'THREAT',
      debrief: {
        outcome: 'PASSED_WITH_CAUTION',
        missedTags: ['FAKE_AUTHORITY'],
        resistedTags: ['THREAT'],
        missedPhrases: ['people pretending to be police or bank officials'],
        resistedPhrases: ['scare tactics and threats of arrest or account loss'],
        spokenText:
          'Practice Drill complete. Great job refusing scare tactics and threats of arrest or account loss. Earlier, watch out for people pretending to be police or bank officials.',
      },
      audioBase64: null,
      ttsFallback: true,
    };
  }

  const formData = new FormData();
  appendVoiceFields(formData, { sessionId, lang, audioBlob, audioMimeType, transcriptFallback });
  const res = await fetch('/api/mode-c/turn', { method: 'POST', body: formData });
  if (!res.ok) throw new Error('Mode C turn failed');
  return res.json();
}
