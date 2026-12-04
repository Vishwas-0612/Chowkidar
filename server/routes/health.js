import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const scenariosPath = path.resolve(__dirname, '../scenarios/drillScenarios.json');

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
        elevenlabs: Boolean(config.elevenLabsApiKey),
      },
      scenariosLoaded,
      timestamp: new Date().toISOString(),
    });
  };
}
