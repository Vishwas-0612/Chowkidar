import { config } from '../config.js';

function mimeToExt(mimeType = '') {
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'mp4';
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) return 'mp3';
  return 'webm';
}

function isFallbackTriggerStatus(status) {
  return status === 401 || status === 429 || status >= 500;
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function transcribeWithSarvam(buffer, mimeType) {
  if (!config.sarvamApiKey) {
    return { ok: false, reason: 'SARVAM_KEY_MISSING', shouldFallback: true };
  }

  try {
    const form = new FormData();
    const ext = mimeToExt(mimeType);
    form.append('file', new Blob([buffer], { type: mimeType || 'audio/webm' }), `audio.${ext}`);
    form.append('model', config.sarvamSttModel);
    form.append('mode', 'transcribe');
    form.append('language_code', 'unknown');

    const resp = await fetchWithTimeout(
      'https://api.sarvam.ai/speech-to-text',
      {
        method: 'POST',
        headers: { 'api-subscription-key': config.sarvamApiKey },
        body: form,
      },
      config.sttTimeoutMs,
    );

    if (!resp.ok) {
      return {
        ok: false,
        reason: `SARVAM_HTTP_${resp.status}`,
        shouldFallback: isFallbackTriggerStatus(resp.status) || resp.status >= 400,
      };
    }

    const data = await resp.json();
    const transcript = (data.transcript || data.text || '').trim();
    if (!transcript) {
      return { ok: false, reason: 'SARVAM_EMPTY_TRANSCRIPT', shouldFallback: true };
    }

    return {
      ok: true,
      transcript,
      language: data.language_code || null,
      provider: 'sarvam',
    };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'SARVAM_TIMEOUT' : 'SARVAM_ERROR';
    return { ok: false, reason, shouldFallback: true };
  }
}

async function transcribeWithElevenLabs(buffer, mimeType) {
  if (!config.elevenLabsApiKey) {
    return { ok: false, reason: 'ELEVENLABS_KEY_MISSING' };
  }

  try {
    const form = new FormData();
    const ext = mimeToExt(mimeType);
    form.append('model_id', 'scribe_v2');
    form.append('file', new Blob([buffer], { type: mimeType || 'audio/webm' }), `audio.${ext}`);

    const resp = await fetchWithTimeout(
      'https://api.elevenlabs.io/v1/speech-to-text',
      {
        method: 'POST',
        headers: { 'xi-api-key': config.elevenLabsApiKey },
        body: form,
      },
      config.elevenLabsFallbackTimeoutMs,
    );

    if (!resp.ok) {
      return { ok: false, reason: `ELEVENLABS_HTTP_${resp.status}` };
    }

    const data = await resp.json();
    const transcript = (data.text || '').trim();
    if (!transcript) {
      return { ok: false, reason: 'ELEVENLABS_EMPTY_TRANSCRIPT' };
    }

    return {
      ok: true,
      transcript,
      language: data.language_code || null,
      provider: 'elevenlabs',
    };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'ELEVENLABS_TIMEOUT' : 'ELEVENLABS_ERROR';
    return { ok: false, reason };
  }
}

/**
 * Transcribes spoken audio using Sarvam AI (saaras:v3) primary
 * with automatic fallback to ElevenLabs (scribe_v2).
 * Returns NEED_CLIENT_STT when both providers fail or yield empty speech.
 */
export async function transcribeAudio(buffer, mimeType = 'audio/webm') {
  if (!buffer || !buffer.length) {
    return { ok: false, status: 'NEED_CLIENT_STT', reason: 'STT_FAILED', transcript: '', provider: null };
  }

  const primary = await transcribeWithSarvam(buffer, mimeType);
  if (primary.ok) {
    return primary;
  }

  const fallback = await transcribeWithElevenLabs(buffer, mimeType);
  if (fallback.ok) {
    return fallback;
  }

  return {
    ok: false,
    status: 'NEED_CLIENT_STT',
    reason: 'STT_FAILED',
    detail: `${primary.reason} -> ${fallback.reason}`,
    transcript: '',
    provider: null,
  };
}

/**
 * Shared multipart voice-or-fallback resolver used across voice routes.
 */
export async function resolveSpokenInput(req) {
  const fallbackTranscript = (req.body?.transcriptFallback || '').trim();
  const audioMimeType = req.body?.audioMimeType || req.file?.mimetype || req.files?.audio?.[0]?.mimetype || 'audio/webm';
  const audioBuffer = req.file?.buffer || req.files?.audio?.[0]?.buffer || null;

  if (audioBuffer?.length) {
    const stt = await transcribeAudio(audioBuffer, audioMimeType);
    if (stt.ok && stt.transcript) {
      return { ok: true, transcript: stt.transcript, sttSource: stt.provider, language: stt.language };
    }
    if (!fallbackTranscript) {
      return { ok: false, needClientStt: true, reason: stt.reason || 'STT_FAILED' };
    }
  }

  if (fallbackTranscript) {
    return { ok: true, transcript: fallbackTranscript, sttSource: 'client_fallback', language: null };
  }

  return { ok: false, needClientStt: false, reason: 'NO_SPEECH_INPUT', transcript: '' };
}
