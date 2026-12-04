import test from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../config.js';
import { transcribeAudio } from '../services/sttService.js';
import { synthesizeSpeech } from '../services/ttsService.js';

test('sttService uses Sarvam primary, falls back to ElevenLabs on 429/5xx, and returns NEED_CLIENT_STT if both fail', async () => {
  const origFetch = global.fetch;
  const origSarvam = config.sarvamApiKey;
  const origEl = config.elevenLabsApiKey;

  try {
    config.sarvamApiKey = 'test-sarvam';
    config.elevenLabsApiKey = 'test-el';

    // 1. Sarvam primary succeeds
    global.fetch = async (url) => {
      assert.equal(url, 'https://api.sarvam.ai/speech-to-text');
      return new Response(JSON.stringify({ transcript: 'namaste test', language_code: 'hi-IN' }), { status: 200 });
    };
    const r1 = await transcribeAudio(Buffer.from('audio-bytes'), 'audio/webm');
    assert.equal(r1.ok, true);
    assert.equal(r1.provider, 'sarvam');
    assert.equal(r1.transcript, 'namaste test');

    // 2. Sarvam returns 429 -> falls back to ElevenLabs scribe_v2
    let calls = 0;
    global.fetch = async (url) => {
      calls += 1;
      if (calls === 1) {
        assert.equal(url, 'https://api.sarvam.ai/speech-to-text');
        return new Response('rate limited', { status: 429 });
      }
      assert.equal(url, 'https://api.elevenlabs.io/v1/speech-to-text');
      return new Response(JSON.stringify({ text: 'hello fallback', language_code: 'en' }), { status: 200 });
    };
    const r2 = await transcribeAudio(Buffer.from('audio-bytes'), 'audio/mp4');
    assert.equal(r2.ok, true);
    assert.equal(r2.provider, 'elevenlabs');
    assert.equal(r2.transcript, 'hello fallback');

    // 3. Both fail -> NEED_CLIENT_STT
    global.fetch = async () => new Response('error', { status: 503 });
    const r3 = await transcribeAudio(Buffer.from('audio-bytes'), 'audio/webm');
    assert.equal(r3.ok, false);
    assert.equal(r3.status, 'NEED_CLIENT_STT');
    assert.equal(r3.reason, 'STT_FAILED');
  } finally {
    global.fetch = origFetch;
    config.sarvamApiKey = origSarvam;
    config.elevenLabsApiKey = origEl;
  }
});

test('ttsService uses Sarvam bulbul:v4 primary, falls back to ElevenLabs, then browser speechSynthesis', async () => {
  const origFetch = global.fetch;
  const origSarvam = config.sarvamApiKey;
  const origEl = config.elevenLabsApiKey;
  const origVoiceHi = config.elevenLabsVoiceHi;

  try {
    config.sarvamApiKey = 'test-sarvam';
    config.elevenLabsApiKey = 'test-el';
    config.elevenLabsVoiceHi = 'voice-hi';

    // 1. Sarvam primary succeeds
    global.fetch = async (url, opts) => {
      assert.equal(url, 'https://api.sarvam.ai/text-to-speech');
      const body = JSON.parse(opts.body);
      assert.equal(body.target_language_code, 'hi-IN');
      assert.equal(body.model, config.sarvamTtsModel);
      assert.equal(body.output_audio_codec, 'mp3');
      return new Response(JSON.stringify({ audios: ['U2FydmFtTVAz'] }), { status: 200 });
    };
    const t1 = await synthesizeSpeech('नमस्ते', 'hi');
    assert.equal(t1.ok, true);
    assert.equal(t1.provider, 'sarvam');
    assert.equal(t1.audioBase64, 'U2FydmFtTVAz');
    assert.equal(t1.ttsFallback, false);

    // 2. Sarvam 500 -> ElevenLabs fallback
    let calls = 0;
    global.fetch = async (url) => {
      calls += 1;
      if (calls === 1) {
        return new Response('sarvam down', { status: 500 });
      }
      assert.ok(url.includes('https://api.elevenlabs.io/v1/text-to-speech/voice-hi'));
      return new Response(Uint8Array.from([1, 2, 3, 4]), { status: 200 });
    };
    const t2 = await synthesizeSpeech('नमस्ते', 'hi');
    assert.equal(t2.ok, true);
    assert.equal(t2.provider, 'elevenlabs');
    assert.equal(t2.ttsFallback, false);
    assert.ok(t2.audioBase64);

    // 3. Both fail -> browser speechSynthesis fallback
    global.fetch = async () => new Response('down', { status: 503 });
    const t3 = await synthesizeSpeech('नमस्ते', 'hi');
    assert.equal(t3.ok, false);
    assert.equal(t3.ttsFallback, true);
    assert.equal(t3.audioBase64, null);
    assert.equal(t3.provider, 'browser');
  } finally {
    global.fetch = origFetch;
    config.sarvamApiKey = origSarvam;
    config.elevenLabsApiKey = origEl;
    config.elevenLabsVoiceHi = origVoiceHi;
  }
});
