import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const config = {
  port: Number(process.env.PORT || 3001),
  nodeEnv: process.env.NODE_ENV || 'development',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
  geminiFallbackModel: process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite',
  sarvamApiKey: process.env.SARVAM_API_KEY || '',
  sarvamSttModel: process.env.SARVAM_STT_MODEL || 'saaras:v3',
  sarvamTtsModel: process.env.SARVAM_TTS_MODEL || 'bulbul:v4-flash',
  sarvamSpeaker: process.env.SARVAM_SPEAKER || 'aayan_hi_conversational',
  elevenLabsApiKey: process.env.ELEVENLABS_API_KEY || '',
  elevenLabsVoiceHi: process.env.ELEVENLABS_VOICE_HI || '',
  elevenLabsVoiceEn: process.env.ELEVENLABS_VOICE_EN || '',
  sttTimeoutMs: 4000,
  ttsTimeoutMs: 3500,
  elevenLabsFallbackTimeoutMs: 8000,
  clientDistDir: path.resolve(__dirname, '../client/dist'),
};
