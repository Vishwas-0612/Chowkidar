/**
 * Pre-generates static MP3 assets in client/public/audio/{en,hi}/
 * using Sarvam AI (bulbul:v4) first with automatic fallback to ElevenLabs (eleven_flash_v2_5):
 *   - partB_urgent.mp3
 *   - welcome.mp3
 *   - fallback_safe.mp3
 *   - drills/<SCENARIO_ID>_turn<N>.mp3 (from server/scenarios/drillScenarios.json)
 *
 * Usage: npm run gen:audio
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { synthesizeSpeech } from '../services/ttsService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const audioRoot = path.resolve(__dirname, '../../client/public/audio');
const scenariosPath = path.resolve(__dirname, '../scenarios/drillScenarios.json');

const STATIC_LINES = {
  en: {
    partB_urgent:
      "Stay calm. Call 1930 and your bank right now, using the number on the back of your card or on your bank's official website.",
    welcome: 'Welcome. Tap a button below to check a message, get urgent help, or practice a call.',
    fallback_safe: 'Stay safe. Never share your OTP, PIN, or bank details. Call 1930 for help.',
  },
  hi: {
    partB_urgent:
      'शांत रहें। अभी 1930 पर कॉल करें और अपने कार्ड के पीछे या बैंक की असली वेबसाइट पर दिए नंबर पर बैंक को फोन करें।',
    welcome: 'नमस्ते। मैसेज जांचने, तुरंत मदद पाने, या अभ्यास कॉल के लिए नीचे बड़ा बटन दबाएं।',
    fallback_safe: 'सावधान रहें। अपना ओटीपी, पिन या बैंक जानकारी कभी न बताएं। मदद के लिए 1930 पर कॉल करें।',
  },
};

async function writeAudioAsset(text, lang, outPath) {
  const result = await synthesizeSpeech(text, lang);
  if (!result.ok || !result.audioBase64) {
    throw new Error(`TTS failed for ${outPath}: ${result.detail || 'No provider succeeded'}`);
  }

  const buffer = Buffer.from(result.audioBase64, 'base64');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buffer);
  console.log(`Generated ${outPath} via ${result.provider} (${buffer.length} bytes)`);
}

async function main() {
  const hasSarvam = Boolean(config.sarvamApiKey);
  const hasElevenLabs = Boolean(config.elevenLabsApiKey && config.elevenLabsVoiceEn && config.elevenLabsVoiceHi);

  if (!hasSarvam && !hasElevenLabs) {
    console.error('Configure SARVAM_API_KEY (primary) or ELEVENLABS_API_KEY + voice IDs (fallback) in .env');
    process.exit(1);
  }

  for (const [lang, entries] of Object.entries(STATIC_LINES)) {
    for (const [key, text] of Object.entries(entries)) {
      await writeAudioAsset(text, lang, path.join(audioRoot, lang, `${key}.mp3`));
    }
  }

  const scenariosData = JSON.parse(fs.readFileSync(scenariosPath, 'utf8'));
  for (const scenario of scenariosData.scenarios || []) {
    for (const turn of scenario.turns || []) {
      for (const lang of ['en', 'hi']) {
        const line = turn.text?.[lang];
        if (!line) continue;
        const outPath = path.join(audioRoot, lang, 'drills', `${scenario.id}_turn${turn.turnIndex}.mp3`);
        await writeAudioAsset(line, lang, outPath);
      }
    }
  }

  console.log('All static & Mode C drill audio files generated successfully.');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
