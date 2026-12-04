import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSpokenDigits,
  normalizeScammerPhone,
  normalizeTxnRefStatus,
  redactFreeText,
  sanitizeModeBSlotValue,
} from '../services/redactor.js';
import { MODE_B_SLOTS, SessionStore } from '../services/sessionStore.js';

test('redactor scrubs 13-19 digit cards, 9-18 digit accounts, and spoken OTP/PINs from free text', () => {
  const raw = 'Lost Rs 5000 from card 4111-2222-3333-4444 account 123456789012 after OTP 482910';
  const result = redactFreeText(raw);

  assert.equal(result.text.includes('4111'), false);
  assert.equal(result.text.includes('123456789012'), false);
  assert.equal(result.text.includes('482910'), false);
  assert.equal(result.text.includes('5000'), true);
  assert.ok(result.redactionsApplied.includes('CARD_DIGITS_SCRUBBED'));
  assert.ok(result.redactionsApplied.includes('ACCOUNT_DIGITS_SCRUBBED'));
  assert.ok(result.redactionsApplied.includes('SECRET_SCRUBBED'));
});

test('scammerPhone slot preserves synthetic 10-digit Indian mobile while scrubbing card runs', () => {
  const clean = normalizeScammerPhone('Caller used +91 99999 00000');
  assert.equal(clean.phone, '9999900000');
  assert.equal(formatSpokenDigits(clean.phone), '9 9 9 9 9 0 0 0 0 0');

  const withCard = sanitizeModeBSlotValue('scammerPhone', 'card 4111 2222 3333 4444', 'en');
  assert.equal(withCard.value.includes('4111'), false);
  assert.ok(withCard.redactionsApplied.includes('CARD_DIGITS_SCRUBBED'));
});

test('hasTxnRef normalizes strictly to Available / Not available and never retains UTR digits', () => {
  const yes = sanitizeModeBSlotValue('hasTxnRef', 'Yes my UTR is 998877665544', 'en');
  assert.equal(yes.value, 'Available');
  assert.equal(yes.value.includes('998877665544'), false);

  assert.equal(normalizeTxnRefStatus('No I do not have it', 'en'), 'Not available');
  assert.equal(normalizeTxnRefStatus('हाँ है', 'hi'), 'उपलब्ध');
  assert.equal(normalizeTxnRefStatus('नहीं है', 'hi'), 'उपलब्ध नहीं');
});

test('SessionStore tracks 8 Mode B slots and phone digit read-back confirmation', () => {
  const store = new SessionStore();
  const s = store.create('MODE_B');
  assert.equal(MODE_B_SLOTS.length, 8);
  assert.equal(store.getNextUnfilledSlot(s), 'whatHappened');

  store.setModeBSlot(s, 'whatHappened', 'Fake KYC call');
  assert.equal(store.getNextUnfilledSlot(s), 'channel');

  // Phone read-back reject -> resets for re-entry
  store.setPendingPhoneConfirmation(s, '9999900001');
  assert.equal(s.awaitingPhoneConfirm, true);
  assert.equal(store.resolvePhoneConfirmation(s, false), null);
  assert.equal(s.slots.scammerPhone, null);

  // Phone read-back accept -> stores confirmed number
  store.setPendingPhoneConfirmation(s, '9999900000');
  assert.equal(store.resolvePhoneConfirmation(s, true), '9999900000');
  assert.equal(s.slots.scammerPhone, '9999900000');
  assert.equal(s.awaitingPhoneConfirm, false);
});
