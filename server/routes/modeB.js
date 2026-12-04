import { filterOutputText } from '../safety/safetyFilter.js';
import {
  buildModeBSummary,
  buildPhoneReadBackPrompt,
  getModeBQuestion,
  getSkippedSlotValue,
  parsePhoneConfirmationIntent,
  resolveModeBSlotValue,
} from '../services/partBSummary.js';
import { normalizeScammerPhone } from '../services/redactor.js';
import { MODE_B_SLOTS, sessionStore } from '../services/sessionStore.js';
import { resolveSpokenInput } from '../services/sttService.js';
import { synthesizeSpeech } from '../services/ttsService.js';

const NEED_STT_TEXT = {
  en: 'Could not hear clearly. Please tap the mic and speak again.',
  hi: 'आवाज़ साफ नहीं सुनाई दी। कृपया माइक दबाकर फिर से बोलें।',
};

export function createModeBTurnHandler(deps = {}) {
  const store = deps.sessionStore || sessionStore;
  const resolveInput = deps.resolveSpokenInput || resolveSpokenInput;
  const resolveSlot = deps.resolveModeBSlotValue || resolveModeBSlotValue;
  const tts = deps.synthesizeSpeech || synthesizeSpeech;

  async function respondCollecting(res, session, nextSlot, lang) {
    const completedCount = MODE_B_SLOTS.filter((s) => session.slots[s] !== null).length;
    const question = getModeBQuestion(nextSlot, lang);
    const safe = filterOutputText(question, { lang });
    const ttsRes = await tts(safe.safeText, lang);

    return res.json({
      sessionId: session.id,
      status: 'COLLECTING',
      currentSlot: nextSlot,
      completedCount,
      totalSlots: MODE_B_SLOTS.length,
      slots: { ...session.slots },
      spokenText: safe.safeText,
      audioBase64: ttsRes.audioBase64,
      audioMimeType: ttsRes.audioMimeType,
      ttsFallback: ttsRes.ttsFallback,
      summary: null,
    });
  }

  async function respondPhoneConfirm(res, session, candidatePhone, lang) {
    const readBack = buildPhoneReadBackPrompt(candidatePhone, lang);
    const ttsRes = await tts(readBack.spokenText, lang);

    return res.json({
      sessionId: session.id,
      status: 'CONFIRM_SCAMMER_PHONE',
      currentSlot: 'scammerPhone',
      completedCount: MODE_B_SLOTS.filter((s) => session.slots[s] !== null).length,
      totalSlots: MODE_B_SLOTS.length,
      candidatePhone,
      spokenDigits: readBack.spokenDigits,
      spokenText: readBack.spokenText,
      audioBase64: ttsRes.audioBase64,
      audioMimeType: ttsRes.audioMimeType,
      ttsFallback: ttsRes.ttsFallback,
      summary: null,
    });
  }

  return async (req, res) => {
    const lang = req.body?.lang === 'hi' ? 'hi' : 'en';
    const session = store.get(req.body?.sessionId) || store.create('MODE_B');
    const skipSlot = req.body?.skipSlot === 'true';
    const phoneConfirmedParam = req.body?.phoneConfirmed;

    // 1. Handle phone number digit read-back confirmation state
    if (session.awaitingPhoneConfirm) {
      if (phoneConfirmedParam === 'true') {
        store.resolvePhoneConfirmation(session, true);
      } else if (phoneConfirmedParam === 'false') {
        store.resolvePhoneConfirmation(session, false);
        return respondCollecting(res, session, 'scammerPhone', lang);
      } else {
        const spoken = await resolveInput(req);
        if (spoken.needClientStt) {
          return res.json({
            status: 'NEED_CLIENT_STT',
            reason: 'STT_FAILED',
            spokenText: NEED_STT_TEXT[lang],
            audioBase64: null,
            ttsFallback: true,
          });
        }
        const newNumber = normalizeScammerPhone(spoken.transcript);
        if (newNumber.phone) {
          store.setPendingPhoneConfirmation(session, newNumber.phone, newNumber.redactionsApplied);
          return respondPhoneConfirm(res, session, newNumber.phone, lang);
        }
        const intent = parsePhoneConfirmationIntent(spoken.transcript);
        if (intent === false) {
          store.resolvePhoneConfirmation(session, false);
          return respondCollecting(res, session, 'scammerPhone', lang);
        }
        if (intent === true) {
          store.resolvePhoneConfirmation(session, true);
        } else {
          return respondPhoneConfirm(res, session, session.candidatePhone, lang);
        }
      }
    } else {
      const currentSlot = store.getNextUnfilledSlot(session);
      if (currentSlot) {
        if (skipSlot) {
          store.setModeBSlot(session, currentSlot, getSkippedSlotValue(currentSlot, lang));
        } else {
          const spoken = await resolveInput(req);
          if (spoken.needClientStt) {
            return res.json({
              status: 'NEED_CLIENT_STT',
              reason: 'STT_FAILED',
              spokenText: NEED_STT_TEXT[lang],
              audioBase64: null,
              ttsFallback: true,
            });
          }

          if (spoken.transcript) {
            const { value, redactionsApplied } = await resolveSlot(currentSlot, spoken.transcript, lang);
            if (currentSlot === 'scammerPhone' && /^[6-9]\d{9}$/.test(value)) {
              store.setPendingPhoneConfirmation(session, value, redactionsApplied);
              return respondPhoneConfirm(res, session, value, lang);
            }
            store.setModeBSlot(session, currentSlot, value, redactionsApplied);
          }
        }
      }
    }

    // 2. Advance to next unfilled slot or build deterministic summary
    const nextSlot = store.getNextUnfilledSlot(session);
    if (nextSlot) {
      return respondCollecting(res, session, nextSlot, lang);
    }

    const summary = buildModeBSummary(session.slots, session.redactionsApplied, lang);
    const ttsRes = await tts(summary.spokenSummary, lang);

    return res.json({
      sessionId: session.id,
      status: 'COMPLETE',
      currentSlot: null,
      completedCount: MODE_B_SLOTS.length,
      totalSlots: MODE_B_SLOTS.length,
      slots: { ...session.slots },
      spokenText: summary.spokenSummary,
      audioBase64: ttsRes.audioBase64,
      audioMimeType: ttsRes.audioMimeType,
      ttsFallback: ttsRes.ttsFallback,
      summary,
    });
  };
}
