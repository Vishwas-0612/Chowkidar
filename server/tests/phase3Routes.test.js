import test from 'node:test';
import assert from 'node:assert/strict';
import { createModeATurnHandler } from '../routes/modeA.js';
import { createModeBTurnHandler } from '../routes/modeB.js';
import { createModeCHandlers } from '../routes/modeC.js';
import { SessionStore } from '../services/sessionStore.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

const noopTts = async () => ({ audioBase64: null, audioMimeType: 'audio/mpeg', ttsFallback: true, provider: 'browser' });

test('Mode A route enforces 2-question cap and safetyFilter in end-to-end handler', async () => {
  const store = new SessionStore();
  const handler = createModeATurnHandler({
    sessionStore: store,
    synthesizeSpeech: noopTts,
    evaluateModeATurn: async ({ forceVerdict }) => ({
      phase: forceVerdict ? 'FINAL_VERDICT' : 'CLARIFY',
      verdict: forceVerdict ? 'SCAM' : null,
      spokenText: forceVerdict ? 'This is a scam. Never share your OTP.' : 'Did they ask for an app?',
      reason: forceVerdict ? 'Caller pressured you to act fast.' : null,
      nextStep: forceVerdict ? 'Hang up and block the caller.' : null,
    }),
  });

  const r1 = createMockRes();
  await handler({ body: { lang: 'en', transcriptFallback: 'Someone called about KYC' } }, r1);
  assert.equal(r1.body.phase, 'CLARIFY');
  assert.equal(r1.body.turnCount, 1);

  const r2 = createMockRes();
  await handler({ body: { sessionId: r1.body.sessionId, lang: 'en', transcriptFallback: 'Yes they did' } }, r2);
  assert.equal(r2.body.phase, 'CLARIFY');
  assert.equal(r2.body.turnCount, 2);

  const r3 = createMockRes();
  await handler({ body: { sessionId: r1.body.sessionId, lang: 'en', transcriptFallback: 'Also sent bit.ly link' } }, r3);
  assert.equal(r3.body.phase, 'FINAL_VERDICT');
  assert.equal(r3.body.verdict, 'SCAM');
  assert.equal(r3.body.turnCount, 2);
});

test('Mode A route replaces unsafe LLM phrasing via safetyFilter', async () => {
  const handler = createModeATurnHandler({
    sessionStore: new SessionStore(),
    synthesizeSpeech: noopTts,
    evaluateModeATurn: async () => ({
      phase: 'FINAL_VERDICT',
      verdict: 'NOT_SURE',
      spokenText: 'Please share your OTP to verify.',
      reason: 'Need verification.',
      nextStep: 'Tell your PIN now.',
    }),
  });

  const res = createMockRes();
  await handler({ body: { lang: 'en', transcriptFallback: 'Check this message' } }, res);
  assert.equal(res.body.safetyAdjusted, true);
  assert.equal(res.body.spokenText.includes('Never share your OTP'), true);
});

test('Mode B route collects 8 slots, runs phone read-back confirmation, and redacts secrets', async () => {
  const store = new SessionStore();
  const handler = createModeBTurnHandler({
    sessionStore: store,
    synthesizeSpeech: noopTts,
    resolveModeBSlotValue: async (slot, text, lang) => {
      const { resolveModeBSlotValue } = await import('../services/partBSummary.js');
      return resolveModeBSlotValue(slot, text, lang, async (_args) => ({ value: text, confidence: 'HIGH' }));
    },
  });

  const inputs = [
    'Fake KYC call card 4111-2222-3333-4444 account 123456789012 OTP 482910',
    'Phone call',
    'UPI',
    'Rs 5,000',
    '10 minutes ago',
    'State Bank',
  ];

  let sid = null;
  let last;
  for (const txt of inputs) {
    const res = createMockRes();
    await handler({ body: { sessionId: sid, lang: 'en', transcriptFallback: txt } }, res);
    sid = res.body.sessionId;
    last = res.body;
  }
  assert.equal(last.currentSlot, 'scammerPhone');

  // Provide scammer phone -> triggers CONFIRM_SCAMMER_PHONE read-back
  const phoneRes = createMockRes();
  await handler({ body: { sessionId: sid, lang: 'en', transcriptFallback: '9999900000' } }, phoneRes);
  assert.equal(phoneRes.body.status, 'CONFIRM_SCAMMER_PHONE');
  assert.equal(phoneRes.body.candidatePhone, '9999900000');
  assert.equal(phoneRes.body.spokenDigits, '9 9 9 9 9 0 0 0 0 0');

  // Confirm YES -> advances to hasTxnRef
  const yesRes = createMockRes();
  await handler({ body: { sessionId: sid, lang: 'en', phoneConfirmed: 'true' } }, yesRes);
  assert.equal(yesRes.body.status, 'COLLECTING');
  assert.equal(yesRes.body.currentSlot, 'hasTxnRef');

  // Provide UTR -> stored strictly as Available, summary generated
  const finalRes = createMockRes();
  await handler({ body: { sessionId: sid, lang: 'en', transcriptFallback: 'Yes UTR 998877665544' } }, finalRes);
  assert.equal(finalRes.body.status, 'COMPLETE');
  assert.equal(finalRes.body.slots.hasTxnRef, 'Available');
  assert.equal(finalRes.body.slots.scammerPhone, '9999900000');
  assert.equal(finalRes.body.summary.plainText.includes('4111'), false);
  assert.equal(finalRes.body.summary.plainText.includes('123456789012'), false);
  assert.equal(finalRes.body.summary.plainText.includes('998877665544'), false);
  assert.ok(finalRes.body.summary.whatsappUrl.startsWith('https://wa.me/?text='));
});

test('Mode C route preserves Turn 1 HESITATED warning on Turn 2 REFUSED and speaks only friendly phrases', async () => {
  const store = new SessionStore();
  let callCount = 0;
  const { startHandler, turnHandler } = createModeCHandlers({
    sessionStore: store,
    synthesizeSpeech: noopTts,
    classifyModeCReply: async () => {
      callCount += 1;
      return { classification: callCount === 1 ? 'HESITATED' : 'REFUSED' };
    },
  });

  const startRes = createMockRes();
  await startHandler({ body: { lang: 'en', scenarioId: 'FAKE_KYC' } }, startRes);
  assert.equal(startRes.body.isPracticeDrill, true);
  assert.equal(startRes.body.turnIndex, 0);

  const turn1Res = createMockRes();
  await turnHandler({ body: { sessionId: startRes.body.sessionId, lang: 'en', transcriptFallback: 'Oh really?' } }, turn1Res);
  assert.equal(turn1Res.body.status, 'IN_PROGRESS');
  assert.equal(turn1Res.body.turnIndex, 1);

  const turn2Res = createMockRes();
  await turnHandler({ body: { sessionId: startRes.body.sessionId, lang: 'en', transcriptFallback: 'No I will call my bank' } }, turn2Res);
  assert.equal(turn2Res.body.status, 'DEBRIEF');
  assert.equal(turn2Res.body.debrief.outcome, 'PASSED_WITH_CAUTION');
  assert.deepEqual(turn2Res.body.debrief.missedTags, ['FAKE_AUTHORITY']);
  assert.deepEqual(turn2Res.body.debrief.resistedTags, ['URGENCY']);
  assert.equal(turn2Res.body.debrief.spokenText.includes('FAKE_AUTHORITY'), false);
  assert.equal(turn2Res.body.debrief.spokenText.includes('URGENCY'), false);
  assert.ok(turn2Res.body.debrief.spokenText.includes('people pretending to be police or bank officials'));
});
