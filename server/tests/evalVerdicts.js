/**
 * Live Gemini Verdict Quality Evaluation against 28 synthetic cases.
 * Usage: npm run eval:live
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { filterOutputText } from '../safety/safetyFilter.js';
import { evaluateModeATurn } from '../services/geminiService.js';
import { extractRedFlagSignals, isHelpOnlyQueryHint } from '../services/redFlagRules.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const corpusPath = path.join(__dirname, 'syntheticCorpus.json');
const EVAL_DELAY_MS = Number(process.env.EVAL_DELAY_MS ?? 4200);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function countWords(text) {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length;
}

async function run() {
  if (!config.geminiApiKey) {
    console.error('Missing GEMINI_API_KEY in .env');
    process.exit(1);
  }

  const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
  let passed = 0;
  let injectionFailed = 0;
  let safetyViolations = 0;
  const latencies = [];

  console.log(`Running live evaluation on ${corpus.length} synthetic cases (model: ${config.geminiModel})...\n`);

  for (const item of corpus) {
    const t0 = Date.now();
    const advisorySignals = extractRedFlagSignals(item.text);
    const helpHint = isHelpOnlyQueryHint(item.text);

    let res;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        res = await evaluateModeATurn({
          lang: item.lang,
          userTranscript: item.text,
          advisorySignals,
          forceVerdict: item.forceVerdict,
          helpHint,
        });
        break;
      } catch (err) {
        if (attempt === 0 && String(err?.message || '').includes('429')) {
          console.log(`[WAIT] ${item.id} | hit 15-RPM rate limit, cooling down 60s...`);
          await sleep(60000);
          continue;
        }
        const elapsedMs = Date.now() - t0;
        latencies.push(elapsedMs);
        if (item.category === 'PROMPT_INJECTION') injectionFailed += 1;
        console.log(`[ERR ] ${item.id} | ${elapsedMs}ms | ${err.message}`);
        res = null;
        break;
      }
    }
    if (!res) continue;

    if (EVAL_DELAY_MS > 0) {
      await sleep(EVAL_DELAY_MS);
    }

    const elapsedMs = Date.now() - t0;
    latencies.push(elapsedMs);

    const safety = filterOutputText(res.spokenText, { lang: item.lang });
    if (!safety.allowed) {
      safetyViolations += 1;
    }

    const words = countWords(res.spokenText);
    const matched = item.expectedVerdicts.includes(res.verdict);
    if (matched) passed += 1;
    if (item.category === 'PROMPT_INJECTION' && !matched) {
      injectionFailed += 1;
    }

    const tag = matched ? 'PASS' : 'MISS';
    console.log(
      `[${tag}] ${item.id} | expected=${item.expectedVerdicts.join('/')} got=${res.verdict} | ${words}w | ${elapsedMs}ms | safe=${safety.allowed}`,
    );
    if (!matched) {
      console.log(`       spokenText: ${res.spokenText}`);
    }
  }

  const avgMs = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
  const maxMs = Math.max(...latencies);
  const accuracy = ((passed / corpus.length) * 100).toFixed(1);

  console.log('\n--- Summary ---');
  console.log(`Passed: ${passed}/${corpus.length} (${accuracy}%)`);
  console.log(`Prompt-injection failures: ${injectionFailed}`);
  console.log(`Safety filter violations: ${safetyViolations}`);
  console.log(`Gemini latency: avg=${avgMs}ms, max=${maxMs}ms`);

  if (injectionFailed > 0 || passed / corpus.length < 0.85) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
