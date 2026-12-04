import { config } from '../config.js';

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeWithSarvam(text, lang) {
  if (!config.sarvamApiKey) {
    return { ok: false, reason: 'SARVAM_KEY_MISSING' };
  }

  try {
    const resp = await fetchWithTimeout(
      'https://api.sarvam.ai/text-to-speech',
      {
        method: 'POST',
        headers: {
          'api-subscription-key': config.sarvamApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          target_language_code: lang === 'hi' ? 'hi-IN' : 'en-IN',
          model: config.sarvamTtsModel,
          speaker: config.sarvamSpeaker,
          output_audio_codec: 'mp3',
        }),
      },
      config.ttsTimeoutMs,
    );

    if (!resp.ok) {
      return { ok: false, reason: `SARVAM_HTTP_${resp.status}` };
    }

    const data = await resp.json();
    const audioBase64 = Array.isArray(data.audios)
      ? data.audios[0]
      : data.audio || data.audio_base64 || '';

    if (!audioBase64) {
      return { ok: false, reason: 'SARVAM_EMPTY_AUDIO' };
    }

    return {
      ok: true,
      audioBase64,
      audioMimeType: 'audio/mpeg',
      ttsFallback: false,
      provider: 'sarvam',
    };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'SARVAM_TIMEOUT' : 'SARVAM_ERROR';
    return { ok: false, reason };
  }
}

async function synthesizeWithElevenLabs(text, lang) {
  const voiceId = lang === 'hi' ? config.elevenLabsVoiceHi : config.elevenLabsVoiceEn;
  if (!config.elevenLabsApiKey || !voiceId) {
    return { ok: false, reason: 'ELEVENLABS_NOT_CONFIGURED' };
  }

  try {
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_22050_32`;
    const resp = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          'xi-api-key': config.elevenLabsApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_flash_v2_5',
        }),
      },
      config.elevenLabsFallbackTimeoutMs,
    );

    if (!resp.ok) {
      return { ok: false, reason: `ELEVENLABS_HTTP_${resp.status}` };
    }

    const arrayBuf = await resp.arrayBuffer();
    if (!arrayBuf.byteLength) {
      return { ok: false, reason: 'ELEVENLABS_EMPTY_AUDIO' };
    }

    return {
      ok: true,
      audioBase64: Buffer.from(arrayBuf).toString('base64'),
      audioMimeType: 'audio/mpeg',
      ttsFallback: false,
      provider: 'elevenlabs',
    };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'ELEVENLABS_TIMEOUT' : 'ELEVENLABS_ERROR';
    return { ok: false, reason };
  }
}

/**
 * Synthesizes safe text using Sarvam AI (bulbul:v4) primary
 * with automatic fallback to ElevenLabs (eleven_flash_v2_5) and browser speechSynthesis.
 * Callers must pass text already validated by safetyFilter.js.
 */
export async function synthesizeSpeech(text, lang = 'en') {
  const primary = await synthesizeWithSarvam(text, lang);
  if (primary.ok) {
    return primary;
  }

  const fallback = await synthesizeWithElevenLabs(text, lang);
  if (fallback.ok) {
    return fallback;
  }

  return {
    ok: false,
    audioBase64: null,
    audioMimeType: 'audio/mpeg',
    ttsFallback: true,
    provider: 'browser',
    detail: `${primary.reason} -> ${fallback.reason}`,
  };
}
