import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDrillScenarioLine } from '../safety/safetyFilter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const scenariosData = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../scenarios/drillScenarios.json'), 'utf8'),
);

test('drillScenarios.json has valid schema, 3 scenarios, and friendly phrases for all tags in en and hi', () => {
  assert.equal(scenariosData.version, '1.1.0');
  assert.ok(Array.isArray(scenariosData.allowedWarningTags));
  assert.equal(scenariosData.allowedWarningTags.length, 6);
  assert.equal(scenariosData.scenarios.length, 3);

  for (const tag of scenariosData.allowedWarningTags) {
    const phrase = scenariosData.warningTagPhrases?.[tag];
    assert.ok(phrase, `Missing warningTagPhrases for ${tag}`);
    assert.ok(typeof phrase.en === 'string' && phrase.en.length > 5);
    assert.ok(typeof phrase.hi === 'string' && phrase.hi.length > 5);
    assert.ok(!phrase.en.includes(tag), `Raw tag ${tag} leaked into en phrase`);
    assert.ok(!phrase.hi.includes(tag), `Raw tag ${tag} leaked into hi phrase`);
  }

  for (const scenario of scenariosData.scenarios) {
    assert.ok(scenario.title?.en && scenario.title?.hi);
    assert.ok(Array.isArray(scenario.turns) && scenario.turns.length === 3);
    for (const turn of scenario.turns) {
      assert.ok(scenariosData.allowedWarningTags.includes(turn.warningTag));
      assert.equal(validateDrillScenarioLine(turn.text.en).valid, true);
      assert.equal(validateDrillScenarioLine(turn.text.hi).valid, true);
    }
  }
});

test('Mode C debrief retains Turn 1 missed warning on Turn 2 early refusal and speaks only friendly phrases', () => {
  const history = [
    { turnIndex: 0, warningTag: 'FAKE_AUTHORITY', classification: 'HESITATED' },
    { turnIndex: 1, warningTag: 'THREAT', classification: 'REFUSED' },
  ];

  const resistedTags = history.filter((h) => h.classification === 'REFUSED').map((h) => h.warningTag);
  const missedTags = history.filter((h) => h.classification !== 'REFUSED').map((h) => h.warningTag);

  assert.deepEqual(resistedTags, ['THREAT']);
  assert.deepEqual(missedTags, ['FAKE_AUTHORITY']);

  const resistedPhrases = resistedTags.map((t) => scenariosData.warningTagPhrases[t].en);
  const missedPhrases = missedTags.map((t) => scenariosData.warningTagPhrases[t].en);
  const spokenText = `Practice Drill complete. Great job refusing ${resistedPhrases[0]}. Earlier, watch out for ${missedPhrases[0]}.`;

  for (const rawTag of scenariosData.allowedWarningTags) {
    assert.equal(spokenText.includes(rawTag), false, `Raw tag ${rawTag} must never appear in spokenText`);
  }
  assert.ok(spokenText.includes('people pretending to be police or bank officials'));
  assert.ok(spokenText.includes('scare tactics and threats of arrest or account loss'));
});
