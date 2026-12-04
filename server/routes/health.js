import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { filterOutputText } from '../safety/safetyFilter.js';
import { transcribeAudio } from '../services/sttService.js';
import { synthesizeSpeech } from '../services/ttsService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const scenariosPath = path.resolve(__dirname, '../scenarios/drillScenarios.json');

const VOICE_PING_REPLIES = {
  en: 'Hello! Your voice connection is working clearly.',
  hi: 'नमस्ते! आपकी आवाज़ साफ सुनाई दे रही है।',
};

export function createHealthRouter() {
  return (req, res) => {
    let scenariosLoaded = [];
    try {
      const raw = JSON.parse(fs.readFileSync(scenariosPath, 'utf8'));
      scenariosLoaded = (raw.scenarios || []).map((s) => s.id);
    } catch {
      scenariosLoaded = [];
    }

    res.json({
      ok: true,
      services: {
        gemini: Boolean(config.geminiApiKey),
        sarvam: Boolean(config.sarvamApiKey),
        elevenlabs: Boolean(config.elevenLabsApiKey),
      },
      models: {
        primary: config.geminiModel,
        fallback: config.geminiFallbackModel,
      },
      scenariosLoaded,
      timestamp: new Date().toISOString(),
    });
  };
}

/**
 * Phase 1 HTTPS real-phone voice round-trip check:
 * record -> STT (Sarvam saaras:v3 -> ElevenLabs scribe_v2) -> safetyFilter -> TTS (Sarvam bulbul:v4 -> ElevenLabs eleven_flash_v2_5).
 */
export function createVoicePingRouter() {
  return async (req, res) => {
    const lang = req.body?.lang === 'hi' ? 'hi' : 'en';
    const fallbackTranscript = (req.body?.transcriptFallback || '').trim();
    const audioMimeType = req.body?.audioMimeType || req.file?.mimetype || 'audio/webm';

    let transcript = fallbackTranscript;
    let sttSource = fallbackTranscript ? 'client_fallback' : 'none';

    if (req.file?.buffer?.length) {
      const stt = await transcribeAudio(req.file.buffer, audioMimeType);
      if (stt.ok && stt.transcript) {
        transcript = stt.transcript;
        sttSource = stt.provider;
      } else if (!fallbackTranscript) {
        return res.json({
          status: 'NEED_CLIENT_STT',
          reason: stt.reason || 'STT_FAILED',
          spokenText: VOICE_PING_REPLIES[lang],
          audioBase64: null,
          ttsFallback: true,
        });
      }
    }

    const safe = filterOutputText(VOICE_PING_REPLIES[lang], { lang });
    const tts = await synthesizeSpeech(safe.safeText, lang);

    res.json({
      status: 'OK',
      sttSource,
      ttsSource: tts.provider,
      transcript: transcript || 'hello',
      spokenText: safe.safeText,
      audioBase64: tts.audioBase64,
      audioMimeType: tts.audioMimeType,
      ttsFallback: tts.ttsFallback,
    });
  };
}
