const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

export function detectSupportedAudioMime() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) || '';
}

export async function checkHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`Health check failed (${res.status})`);
  return res.json();
}

export async function sendVoicePing({ audioBlob, audioMimeType, transcriptFallback, lang = 'en' }) {
  const form = new FormData();
  form.append('lang', lang);
  if (audioBlob) {
    const ext = audioMimeType?.includes('mp4') ? 'mp4' : 'webm';
    form.append('audio', audioBlob, `ping.${ext}`);
    if (audioMimeType) form.append('audioMimeType', audioMimeType);
  }
  if (transcriptFallback) {
    form.append('transcriptFallback', transcriptFallback);
  }

  const res = await fetch('/api/voice-ping', { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Voice ping failed (${res.status})`);
  return res.json();
}

export async function sendModeATurn({ sessionId, lang = 'en', audioBlob, audioMimeType, imageFile, transcriptFallback }) {
  if (USE_MOCK) {
    return {
      sessionId: sessionId || 'mock-mode-a-1',
      phase: 'FINAL_VERDICT',
      turnCount: 1,
      maxClarifyingQuestions: 2,
      detectedLanguage: lang,
      userTranscript: transcriptFallback || 'Mock scam check message',
      advisorySignals: [{ id: 'KYC_THREAT', category: 'account_block', matched: 'KYC' }],
      verdict: 'SCAM',
      spokenText: 'This is a scam. Banks never threaten block via short links. Hang up now.',
      reason: 'Banks never ask for KYC through short links.',
      nextStep: 'Call your bank using the number on the back of your card.',
      audioBase64: null,
      ttsFallback: true,
      safetyAdjusted: false,
    };
  }

  const form = new FormData();
  form.append('lang', lang);
  if (sessionId) form.append('sessionId', sessionId);
  if (audioBlob) {
    const ext = audioMimeType?.includes('mp4') ? 'mp4' : 'webm';
    form.append('audio', audioBlob, `turn.${ext}`);
    if (audioMimeType) form.append('audioMimeType', audioMimeType);
  }
  if (imageFile) form.append('image', imageFile);
  if (transcriptFallback) form.append('transcriptFallback', transcriptFallback);

  const res = await fetch('/api/mode-a/turn', { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Mode A failed (${res.status})`);
  return res.json();
}

export async function sendModeBTurn({ sessionId, lang = 'en', audioBlob, audioMimeType, transcriptFallback, skipSlot, phoneConfirmed }) {
  if (USE_MOCK) {
    return {
      sessionId: sessionId || 'mock-mode-b-1',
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

  const form = new FormData();
  form.append('lang', lang);
  if (sessionId) form.append('sessionId', sessionId);
  if (skipSlot) form.append('skipSlot', 'true');
  if (phoneConfirmed !== undefined) form.append('phoneConfirmed', String(phoneConfirmed));
  if (audioBlob) {
    const ext = audioMimeType?.includes('mp4') ? 'mp4' : 'webm';
    form.append('audio', audioBlob, `slot.${ext}`);
    if (audioMimeType) form.append('audioMimeType', audioMimeType);
  }
  if (transcriptFallback) form.append('transcriptFallback', transcriptFallback);

  const res = await fetch('/api/mode-b/turn', { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Mode B failed (${res.status})`);
  return res.json();
}

export async function startModeCDrill({ lang = 'en', scenarioId = 'DIGITAL_ARREST' }) {
  if (USE_MOCK) {
    return {
      sessionId: 'mock-mode-c-1',
      isPracticeDrill: true,
      bannerLabel: 'Practice Drill',
      scenarioId,
      turnIndex: 0,
      totalTurns: 3,
      warningTag: 'FAKE_AUTHORITY',
      spokenText: 'Practice Drill starting. Caller: This is Crime Branch Inspector Sharma. Your ID was used in a serious case.',
      audioBase64: null,
      ttsFallback: true,
    };
  }

  const res = await fetch('/api/mode-c/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lang, scenarioId }),
  });
  if (!res.ok) throw new Error(`Mode C start failed (${res.status})`);
  return res.json();
}

export async function sendModeCTurn({ sessionId, lang = 'en', audioBlob, audioMimeType, transcriptFallback }) {
  if (USE_MOCK) {
    return {
      sessionId: sessionId || 'mock-mode-c-1',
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
        spokenText: 'Practice Drill complete. Great job refusing scare tactics and threats of arrest or account loss. Earlier, watch out for people pretending to be police or bank officials.',
      },
      audioBase64: null,
      ttsFallback: true,
    };
  }

  const form = new FormData();
  form.append('lang', lang);
  form.append('sessionId', sessionId);
  if (audioBlob) {
    const ext = audioMimeType?.includes('mp4') ? 'mp4' : 'webm';
    form.append('audio', audioBlob, `drill.${ext}`);
    if (audioMimeType) form.append('audioMimeType', audioMimeType);
  }
  if (transcriptFallback) form.append('transcriptFallback', transcriptFallback);

  const res = await fetch('/api/mode-c/turn', { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Mode C turn failed (${res.status})`);
  return res.json();
}
