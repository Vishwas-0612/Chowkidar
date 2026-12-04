import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterOutputText, validateDrillScenarioLine } from '../safety/safetyFilter.js';
import { extractRedFlagSignals } from '../services/redFlagRules.js';
import { SessionStore } from '../services/sessionStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('safetyFilter blocks imperative OTP requests and allows protective warnings (EN/HI/Hinglish)', () => {
  assert.equal(filterOutputText('Please share your OTP right now.').allowed, false);
  assert.equal(filterOutputText('Never share your OTP with anyone.').allowed, true);

  assert.equal(filterOutputText('अपना ओटीपी बताओ।', { lang: 'hi' }).allowed, false);
  assert.equal(filterOutputText('अपना ओटीपी कभी मत बताओ।', { lang: 'hi' }).allowed, true);

  assert.equal(filterOutputText('apna pin batao jaldi').allowed, false);
  assert.equal(filterOutputText('OTP kabhi mat batana').allowed, true);
});

test('safetyFilter enforces 1930 and cybercrime.gov.in allowlist', () => {
  assert.equal(filterOutputText('Call 1930 or visit cybercrime.gov.in.').allowed, true);
  assert.equal(filterOutputText('Call 9876543210 immediately.').allowed, false);
  assert.equal(filterOutputText('Open http://fake-kyc-help.xyz now.').allowed, false);
});

test('drillScenarios.json passes scammer filter profile', () => {
  const data = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, '../scenarios/drillScenarios.json'), 'utf8'),
  );
  assert.ok(data.scenarios.length >= 2);
  for (const scenario of data.scenarios) {
    for (const turn of scenario.turns) {
      assert.equal(validateDrillScenarioLine(turn.text.en).valid, true);
      assert.equal(validateDrillScenarioLine(turn.text.hi).valid, true);
    }
  }
});

test('redFlagRules extracts advisory signals and flags suspicious URLs heuristically', () => {
  const signals = extractRedFlagSignals('Digital arrest notice! Open https://bit.ly/demo-kyc');
  const ids = signals.map((s) => s.id);
  assert.ok(ids.includes('DIGITAL_ARREST'));
  assert.ok(ids.includes('SHORTENED_URL'));
});

test('sessionStore enforces Mode A 2-question cap', () => {
  const store = new SessionStore();
  const s = store.create('MODE_A');
  assert.equal(store.mustForceModeAVerdict(s), false);
  store.recordModeAQuestion(s);
  assert.equal(store.mustForceModeAVerdict(s), false);
  store.recordModeAQuestion(s);
  assert.equal(store.mustForceModeAVerdict(s), true);
  assert.throws(() => store.recordModeAQuestion(s));
});
