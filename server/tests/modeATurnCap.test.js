import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_MODE_A_QUESTIONS, SessionStore } from '../services/sessionStore.js';

function simulateModeATurn(store, sessionId, mockGeminiPhase) {
  const session = sessionId ? store.get(sessionId) : store.create('MODE_A');
  const forceVerdict = store.mustForceModeAVerdict(session);
  const effectivePhase = forceVerdict ? 'FINAL_VERDICT' : mockGeminiPhase;

  if (effectivePhase === 'CLARIFY') {
    store.recordModeAQuestion(session);
    return { sessionId: session.id, phase: 'CLARIFY', questionsAsked: session.questionsAsked };
  }

  return { sessionId: session.id, phase: 'FINAL_VERDICT', questionsAsked: session.questionsAsked };
}

test('SessionStore enforces hard turnCount <= 2 cap even when Gemini requests CLARIFY 3 times', () => {
  const store = new SessionStore();

  const t1 = simulateModeATurn(store, null, 'CLARIFY');
  assert.equal(t1.phase, 'CLARIFY');
  assert.equal(t1.questionsAsked, 1);

  const t2 = simulateModeATurn(store, t1.sessionId, 'CLARIFY');
  assert.equal(t2.phase, 'CLARIFY');
  assert.equal(t2.questionsAsked, 2);

  // Submission 3 must force FINAL_VERDICT in code
  const t3 = simulateModeATurn(store, t1.sessionId, 'CLARIFY');
  assert.equal(t3.phase, 'FINAL_VERDICT');
  assert.equal(t3.questionsAsked, MAX_MODE_A_QUESTIONS);
  assert.throws(() => store.recordModeAQuestion(store.get(t1.sessionId)));
});

test('SessionStore prunes expired sessions by TTL', () => {
  const store = new SessionStore(10);
  const s = store.create('MODE_A');
  s.updatedAt = Date.now() - 100;
  assert.equal(store.get(s.id), null);
});
