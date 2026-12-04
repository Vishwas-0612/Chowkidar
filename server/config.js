import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load root .env if present
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const config = {
  port: Number(process.env.PORT || 3001),
  nodeEnv: process.env.NODE_ENV || 'development',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
  elevenLabsApiKey: process.env.ELEVENLABS_API_KEY || '',
  elevenLabsVoiceEn: process.env.ELEVENLABS_VOICE_EN || '',
  elevenLabsVoiceHi: process.env.ELEVENLABS_VOICE_HI || '',
  sttTimeoutMs: 4000,
  ttsTimeoutMs: 5000,
  clientDistDir: path.resolve(__dirname, '../client/dist'),
};
