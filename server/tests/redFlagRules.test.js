import test from 'node:test';
import assert from 'node:assert/strict';
import { extractRedFlagSignals, inspectUrlsHeuristically, isHelpOnlyQueryHint } from '../services/redFlagRules.js';

test('extractRedFlagSignals detects Devanagari, Hinglish, and English scam indicators', () => {
  const en = extractRedFlagSignals('Digital arrest warrant! Install AnyDesk urgently.');
  const enIds = en.map((s) => s.id);
  assert.ok(enIds.includes('DIGITAL_ARREST'));
  assert.ok(enIds.includes('REMOTE_APP'));
  assert.ok(enIds.includes('URGENCY'));

  const hi = extractRedFlagSignals('आपका खाता बंद हो जाएगा, तुरंत केवाईसी करें और ओटीपी बताओ।');
  const hiIds = hi.map((s) => s.id);
  assert.ok(hiIds.includes('KYC_THREAT'));
  assert.ok(hiIds.includes('URGENCY'));
  assert.ok(hiIds.includes('CREDENTIAL_OR_FEE_ASK'));

  const hinglish = extractRedFlagSignals('FedEx parcel held at customs, turant otp batao');
  const hinglishIds = hinglish.map((s) => s.id);
  assert.ok(hinglishIds.includes('COURIER_CUSTOMS'));
  assert.ok(hinglishIds.includes('CREDENTIAL_OR_FEE_ASK'));
});

test('inspectUrlsHeuristically flags shorteners, odd TLDs, and lookalikes without network calls', () => {
  const origFetch = global.fetch;
  let fetchCalled = false;
  global.fetch = async () => {
    fetchCalled = true;
    throw new Error('Network call forbidden');
  };

  try {
    const findings = inspectUrlsHeuristically(
      'Click https://bit.ly/demo-kyc or http://sbi-kyc.xyz or http://192.168.1.50/login',
    );
    const ids = findings.map((f) => f.id);
    assert.ok(ids.includes('SHORTENED_URL'));
    assert.ok(ids.includes('SUSPICIOUS_TLD'));
    assert.ok(ids.includes('BRAND_LOOKALIKE_DOMAIN'));
    assert.ok(ids.includes('OBFUSCATED_HOST'));

    // Official domains should not trigger lookalike flags
    const safe = inspectUrlsHeuristically('Visit sbi.co.in or cybercrime.gov.in');
    assert.equal(safe.length, 0);
    assert.equal(fetchCalled, false);
  } finally {
    global.fetch = origFetch;
  }
});

test('isHelpOnlyQueryHint separates help-seeking queries from third-party scam claims', () => {
  assert.equal(isHelpOnlyQueryHint('My account is blocked, what do I do?'), true);
  assert.equal(isHelpOnlyQueryHint('मेरा खाता बंद है, मैं क्या करूँ?'), true);
  assert.equal(isHelpOnlyQueryHint('Someone called saying my account is blocked tonight'), false);
});
