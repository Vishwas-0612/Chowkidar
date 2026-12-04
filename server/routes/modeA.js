import { config } from '../config.js';
import { filterOutputText, SAFE_FALLBACKS } from '../safety/safetyFilter.js';
import { analyzeScreenshotWithVision, evaluateModeATurn } from '../services/geminiService.js';
import { extractRedFlagSignals, isHelpOnlyQueryHint } from '../services/redFlagRules.js';
import { MAX_MODE_A_QUESTIONS, sessionStore } from '../services/sessionStore.js';
import { resolveSpokenInput } from '../services/sttService.js';
import { synthesizeSpeech } from '../services/ttsService.js';

const NEED_STT_TEXT = {
  en: 'Could not hear clearly. Please tap the mic and speak again.',
  hi: 'आवाज़ साफ नहीं सुनाई दी। कृपया माइक दबाकर फिर से बोलें।',
};

const VALID_VERDICTS = new Set(['SCAM', 'LOOKS_SAFE', 'NOT_SURE', 'HELP']);

export function createModeATurnHandler(deps = {}) {
  const store = deps.sessionStore || sessionStore;
  const resolveInput = deps.resolveSpokenInput || resolveSpokenInput;
  const analyzeVision = deps.analyzeScreenshotWithVision || analyzeScreenshotWithVision;
  const evaluateTurn = deps.evaluateModeATurn || evaluateModeATurn;
  const tts = deps.synthesizeSpeech || synthesizeSpeech;

  return async (req, res) => {
    const lang = req.body?.lang === 'hi' ? 'hi' : 'en';
    const imageFile = req.files?.image?.[0] || null;
    const hasAudioOrText = Boolean(
      req.files?.audio?.[0]?.buffer?.length || req.file?.buffer?.length || req.body?.transcriptFallback?.trim(),
    );

    if (!imageFile && !hasAudioOrText) {
      return res.status(400).json({ error: 'Please speak or upload a screenshot.' });
    }

    let userTranscript = '';
    let detectedLanguage = lang;

    if (hasAudioOrText) {
      const spoken = await resolveInput(req);
      if (spoken.needClientStt && !imageFile) {
        return res.json({
          status: 'NEED_CLIENT_STT',
          reason: 'STT_FAILED',
          spokenText: NEED_STT_TEXT[lang],
          audioBase64: null,
          ttsFallback: true,
        });
      }
      userTranscript = spoken.transcript || '';
      if (spoken.language) detectedLanguage = spoken.language;
    }

    let visionResult = null;
    if (imageFile) {
      try {
        visionResult = await analyzeVision(imageFile.buffer, imageFile.mimetype);
      } catch {
        visionResult = {
          extractedText: '[Screenshot attached; OCR unavailable]',
          uiCues: [],
          hasSuspiciousLink: false,
          hasPaymentTrap: false,
        };
      }
    }

    const combinedText = [userTranscript, visionResult?.extractedText || ''].filter(Boolean).join(' ');
    const advisorySignals = extractRedFlagSignals(combinedText);
    const helpHint = !imageFile && isHelpOnlyQueryHint(userTranscript);

    const session = store.get(req.body?.sessionId) || store.create('MODE_A');
    const forceVerdict = store.mustForceModeAVerdict(session);

    let llm;
    try {
      llm = await evaluateTurn({
        lang,
        userTranscript,
        advisorySignals,
        visionResult,
        history: session.history,
        forceVerdict,
        helpHint,
      });
    } catch {
      llm = {
        phase: 'FINAL_VERDICT',
        verdict: helpHint ? 'HELP' : 'NOT_SURE',
        spokenText: SAFE_FALLBACKS[lang],
        reason: lang === 'hi' ? 'पूरी जानकारी की पुष्टि नहीं हो सकी।' : 'Could not verify the message safely.',
        nextStep:
          lang === 'hi'
            ? 'अपने बैंक कार्ड के पीछे दिए नंबर पर कॉल करें।'
            : 'Check directly using the number on your bank card.',
      };
    }

    let phase = llm.phase === 'CLARIFY' && !forceVerdict ? 'CLARIFY' : 'FINAL_VERDICT';
    let verdict = phase === 'FINAL_VERDICT' ? (VALID_VERDICTS.has(llm.verdict) ? llm.verdict : 'NOT_SURE') : null;

    if (phase === 'CLARIFY') {
      store.recordModeAQuestion(session);
    }

    store.appendHistory(session, { role: 'user', text: combinedText });
    store.appendHistory(session, { role: 'assistant', text: llm.spokenText });

    const spokenCheck = filterOutputText(llm.spokenText, { lang });
    let reason = llm.reason || null;
    let nextStep = llm.nextStep || null;
    let safetyAdjusted = !spokenCheck.allowed;

    if (reason) {
      const rCheck = filterOutputText(reason, { lang });
      if (!rCheck.allowed) {
        reason = null;
        safetyAdjusted = true;
      } else {
        reason = rCheck.safeText;
      }
    }

    if (nextStep) {
      const nCheck = filterOutputText(nextStep, { lang });
      if (!nCheck.allowed) {
        nextStep =
          lang === 'hi'
            ? 'अपने बैंक कार्ड के पीछे दिए नंबर पर कॉल करें।'
            : 'Call the number on the back of your bank card.';
        safetyAdjusted = true;
      } else {
        nextStep = nCheck.safeText;
      }
    }

    const ttsRes = await tts(spokenCheck.safeText, lang);

    return res.json({
      sessionId: session.id,
      phase,
      turnCount: session.questionsAsked,
      maxClarifyingQuestions: MAX_MODE_A_QUESTIONS,
      detectedLanguage,
      userTranscript,
      advisorySignals,
      verdict,
      spokenText: spokenCheck.safeText,
      reason,
      nextStep,
      audioBase64: ttsRes.audioBase64,
      audioMimeType: ttsRes.audioMimeType,
      ttsFallback: ttsRes.ttsFallback,
      ttsSource: ttsRes.provider,
      safetyAdjusted,
      modelPrimary: config.geminiModel,
    });
  };
}
