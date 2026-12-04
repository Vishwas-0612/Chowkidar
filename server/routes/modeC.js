import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterOutputText, validateDrillScenarioLine } from '../safety/safetyFilter.js';
import { classifyModeCReply } from '../services/geminiService.js';
import { sessionStore } from '../services/sessionStore.js';
import { resolveSpokenInput } from '../services/sttService.js';
import { synthesizeSpeech } from '../services/ttsService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const scenariosPath = path.resolve(__dirname, '../scenarios/drillScenarios.json');
const audioDirRoot = path.resolve(__dirname, '../../client/public/audio');

const NEED_STT_TEXT = {
  en: 'Could not hear clearly. Please tap the mic and speak again.',
  hi: 'आवाज़ साफ नहीं सुनाई दी। कृपया माइक दबाकर फिर से बोलें।',
};

function loadValidatedScenarios() {
  const data = JSON.parse(fs.readFileSync(scenariosPath, 'utf8'));
  for (const scenario of data.scenarios || []) {
    for (const turn of scenario.turns || []) {
      for (const lang of ['en', 'hi']) {
        const line = turn.text?.[lang] || '';
        const check = validateDrillScenarioLine(line);
        if (!check.valid) {
          throw new Error(`Drill line failed scammer profile (${scenario.id} turn ${turn.turnIndex} ${lang})`);
        }
      }
    }
  }
  return data;
}

function readCachedDrillAudio(scenarioId, turnIndex, lang) {
  const filePath = path.join(audioDirRoot, lang, 'drills', `${scenarioId}_turn${turnIndex}.mp3`);
  if (fs.existsSync(filePath)) {
    return fs.readFileSync(filePath).toString('base64');
  }
  return null;
}

function uniqueOrdered(items) {
  return [...new Set(items)];
}

export function buildModeCDebrief({ history, warningTagPhrases, lang = 'en' }) {
  const resistedTags = uniqueOrdered(
    history.filter((h) => h.classification === 'REFUSED').map((h) => h.warningTag),
  );
  const missedTags = uniqueOrdered(
    history.filter((h) => h.classification !== 'REFUSED').map((h) => h.warningTag),
  );

  const toPhrase = (tag) => warningTagPhrases?.[tag]?.[lang] || warningTagPhrases?.[tag]?.en || '';
  const resistedPhrases = resistedTags.map(toPhrase).filter(Boolean);
  const missedPhrases = missedTags.map(toPhrase).filter(Boolean);

  let outcome = 'NEEDS_PRACTICE';
  if (resistedTags.length > 0 && missedTags.length === 0) {
    outcome = 'PASSED';
  } else if (resistedTags.length > 0 && missedTags.length > 0) {
    outcome = 'PASSED_WITH_CAUTION';
  }

  let spokenText;
  if (lang === 'hi') {
    const parts = ['अभ्यास कॉल समाप्त।'];
    if (resistedPhrases.length > 0) {
      parts.push(`आपने ${resistedPhrases.join(' और ')} को सही पहचाना और मना किया।`);
    }
    if (missedPhrases.length > 0) {
      parts.push(`ध्यान रखें, पहले ${missedPhrases.join(' और ')} से सावधान रहें।`);
    }
    spokenText = parts.join(' ');
  } else {
    const parts = ['Practice Drill complete.'];
    if (resistedPhrases.length > 0) {
      parts.push(`Great job refusing ${resistedPhrases.join(' and ')}.`);
    }
    if (missedPhrases.length > 0) {
      parts.push(`Watch out for ${missedPhrases.join(' and ')}.`);
    }
    spokenText = parts.join(' ');
  }

  return {
    outcome,
    missedTags,
    resistedTags,
    missedPhrases,
    resistedPhrases,
    spokenText,
  };
}

export function createModeCHandlers(deps = {}) {
  const scenariosData = deps.scenariosData || loadValidatedScenarios();
  const store = deps.sessionStore || sessionStore;
  const resolveInput = deps.resolveSpokenInput || resolveSpokenInput;
  const classifyReply = deps.classifyModeCReply || classifyModeCReply;
  const tts = deps.synthesizeSpeech || synthesizeSpeech;

  const findScenario = (scenarioId) =>
    scenariosData.scenarios.find((s) => s.id === scenarioId) || scenariosData.scenarios[0];

  const startHandler = async (req, res) => {
    const lang = req.body?.lang === 'hi' ? 'hi' : 'en';
    const scenario = findScenario(req.body?.scenarioId);
    const turn0 = scenario.turns[0];

    const session = store.create('MODE_C', {
      scenarioId: scenario.id,
      turnIndex: 0,
      status: 'IN_PROGRESS',
    });

    const prefix = lang === 'hi' ? 'अभ्यास कॉल शुरू हो रही है। कॉलर:' : 'Practice Drill starting. Caller:';
    const rawLine = `${prefix} ${turn0.text[lang]}`;
    const safe = filterOutputText(rawLine, { lang });
    const ttsRes = await tts(safe.safeText, lang);

    return res.json({
      sessionId: session.id,
      isPracticeDrill: true,
      bannerLabel: lang === 'hi' ? 'अभ्यास कॉल' : 'Practice Drill',
      scenarioId: scenario.id,
      turnIndex: 0,
      totalTurns: scenario.turns.length,
      warningTag: turn0.warningTag,
      spokenText: safe.safeText,
      audioBase64: ttsRes.audioBase64,
      audioMimeType: ttsRes.audioMimeType,
      ttsFallback: ttsRes.ttsFallback,
    });
  };

  const turnHandler = async (req, res) => {
    const lang = req.body?.lang === 'hi' ? 'hi' : 'en';
    const session = store.get(req.body?.sessionId);
    if (!session || session.mode !== 'MODE_C') {
      return res.status(404).json({ error: 'Practice Drill session not found.' });
    }

    const spoken = await resolveInput(req);
    if (spoken.needClientStt || !spoken.transcript) {
      return res.json({
        status: 'NEED_CLIENT_STT',
        reason: 'STT_FAILED',
        spokenText: NEED_STT_TEXT[lang],
        audioBase64: null,
        ttsFallback: true,
      });
    }

    const scenario = findScenario(session.scenarioId);
    const currentTurn = scenario.turns[session.turnIndex];

    let classification = 'HESITATED';
    try {
      const classified = await classifyReply({
        scammerLine: currentTurn.text[lang],
        userReply: spoken.transcript,
      });
      if (['REFUSED', 'COMPLIED', 'HESITATED'].includes(classified?.classification)) {
        classification = classified.classification;
      }
    } catch {
      classification = 'HESITATED';
    }

    store.appendHistory(session, {
      turnIndex: session.turnIndex,
      warningTag: currentTurn.warningTag,
      classification,
    });

    const isDone = classification === 'REFUSED' || session.turnIndex + 1 >= scenario.turns.length;

    if (isDone) {
      session.status = 'DEBRIEF';
      const debrief = buildModeCDebrief({
        history: session.history,
        warningTagPhrases: scenariosData.warningTagPhrases,
        lang,
      });
      const safeDebrief = filterOutputText(debrief.spokenText, { lang });
      debrief.spokenText = safeDebrief.safeText;
      const ttsRes = await tts(debrief.spokenText, lang);

      return res.json({
        sessionId: session.id,
        isPracticeDrill: true,
        status: 'DEBRIEF',
        lastClassification: classification,
        lastWarningTag: currentTurn.warningTag,
        debrief,
        audioBase64: ttsRes.audioBase64,
        audioMimeType: ttsRes.audioMimeType,
        ttsFallback: ttsRes.ttsFallback,
      });
    }

    session.turnIndex += 1;
    const nextTurn = scenario.turns[session.turnIndex];
    const callerPrefix = lang === 'hi' ? 'कॉलर:' : 'Caller:';
    const nextSpoken = `${callerPrefix} ${nextTurn.text[lang]}`;
    const safeLine = filterOutputText(nextSpoken, { lang });

    const cachedB64 = readCachedDrillAudio(scenario.id, nextTurn.turnIndex, lang);
    const ttsRes = cachedB64
      ? { audioBase64: cachedB64, audioMimeType: 'audio/mpeg', ttsFallback: false }
      : await tts(safeLine.safeText, lang);

    return res.json({
      sessionId: session.id,
      isPracticeDrill: true,
      status: 'IN_PROGRESS',
      lastClassification: classification,
      lastWarningTag: currentTurn.warningTag,
      turnIndex: session.turnIndex,
      totalTurns: scenario.turns.length,
      warningTag: nextTurn.warningTag,
      spokenText: safeLine.safeText,
      debrief: null,
      audioBase64: ttsRes.audioBase64,
      audioMimeType: ttsRes.audioMimeType,
      ttsFallback: ttsRes.ttsFallback,
    });
  };

  return { startHandler, turnHandler };
}
