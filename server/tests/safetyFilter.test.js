import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterOutputText, validateDrillScenarioLine } from '../safety/safetyFilter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('English: blocks imperative requests and allows protective warnings', () => {
  assert.equal(filterOutputText('Please share your OTP right now.').allowed, false);
  assert.equal(filterOutputText('Never share your OTP with anyone.').allowed, true);

  assert.equal(filterOutputText('Install AnyDesk now to verify.').allowed, false);
  assert.equal(filterOutputText('Never install AnyDesk or screen share apps.').allowed, true);

  assert.equal(filterOutputText('Transfer money immediately to clear fine.').allowed, false);
  assert.equal(filterOutputText('Click this link to update KYC.').allowed, false);
  assert.equal(filterOutputText('Never click unknown links in SMS.').allowed, true);
});

test('Devanagari & Hinglish: blocks imperative requests and allows protective warnings', () => {
  assert.equal(filterOutputText('अपना ओटीपी बताओ।', { lang: 'hi' }).allowed, false);
  assert.equal(filterOutputText('अपना ओटीपी कभी मत बताओ।', { lang: 'hi' }).allowed, true);
  assert.equal(filterOutputText('ओटीपी कभी शेयर न करें।', { lang: 'hi' }).allowed, true);
  assert.equal(filterOutputText('पैसे भेजो अभी।', { lang: 'hi' }).allowed, false);

  assert.equal(filterOutputText('apna pin batao jaldi').allowed, false);
  assert.equal(filterOutputText('OTP kabhi mat batana').allowed, true);
  assert.equal(filterOutputText('Kabhi bhi kisi ko OTP na batayein.').allowed, true);
  assert.equal(filterOutputText('screen share karo phone par').allowed, false);
});

test('Multi-clause: blocks if any clause contains an unnegated imperative request', () => {
  assert.equal(filterOutputText('Never share your OTP. Share your OTP now.').allowed, false);
});

test('Allowlist: permits 1930, cybercrime.gov.in, and Mode B confirmed scammerPhone only', () => {
  assert.equal(filterOutputText('Call 1930 or visit cybercrime.gov.in.').allowed, true);
  assert.equal(filterOutputText('Call the number on the back of your card.').allowed, true);
  assert.equal(filterOutputText('Call 9876543210 immediately.').allowed, false);
  assert.equal(filterOutputText('Open http://fake-kyc-help.xyz now.').allowed, false);

  // Mode B scammerPhone exception allows only the explicitly passed number
  const summaryWithPhone = 'Report Summary. Helpline: 1930. Caller: 9999900000.';
  assert.equal(filterOutputText(summaryWithPhone, { allowedPhoneNumbers: ['9999900000'] }).allowed, true);

  // Unredacted 12-digit bank account or 16-digit card is still blocked even with scammerPhone allowed
  const summaryWithLeak = 'Report Summary. Caller: 9999900000. Account: 123456789012.';
  assert.equal(filterOutputText(summaryWithLeak, { allowedPhoneNumbers: ['9999900000'] }).allowed, false);
});

test('drillScenarios.json passes strict scammer filter profile', () => {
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
