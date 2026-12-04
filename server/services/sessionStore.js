import crypto from 'node:crypto';

const DEFAULT_TTL_MS = 30 * 60 * 1000;
const MAX_MODE_A_QUESTIONS = 2;

export const MODE_B_SLOTS = [
  'whatHappened',
  'channel',
  'paymentMode',
  'approxAmount',
  'timeAgo',
  'bankName',
  'scammerPhone',
  'hasTxnRef',
];

function createInitialModeBState() {
  const slots = Object.fromEntries(MODE_B_SLOTS.map((slot) => [slot, null]));
  return {
    slots,
    awaitingPhoneConfirm: false,
    candidatePhone: null,
    redactionsApplied: [],
  };
}

export class SessionStore {
  constructor(ttlMs = DEFAULT_TTL_MS) {
    this.ttlMs = ttlMs;
    this.sessions = new Map();
  }

  _pruneExpired(now = Date.now()) {
    for (const [id, session] of this.sessions.entries()) {
      if (now - session.updatedAt > this.ttlMs) {
        this.sessions.delete(id);
      }
    }
  }

  create(mode, initialData = {}) {
    this._pruneExpired();
    const id = crypto.randomUUID();
    const now = Date.now();
    const modeDefaults = mode === 'MODE_B' ? createInitialModeBState() : {};
    const session = {
      id,
      mode,
      questionsAsked: 0,
      history: [],
      createdAt: now,
      updatedAt: now,
      ...modeDefaults,
      ...initialData,
    };
    this.sessions.set(id, session);
    return session;
  }

  get(id) {
    if (!id) return null;
    this._pruneExpired();
    const session = this.sessions.get(id) || null;
    if (session) {
      session.updatedAt = Date.now();
    }
    return session;
  }

  // --- Mode A Helpers ---

  mustForceModeAVerdict(session) {
    return Boolean(session && session.questionsAsked >= MAX_MODE_A_QUESTIONS);
  }

  recordModeAQuestion(session) {
    if (session.questionsAsked >= MAX_MODE_A_QUESTIONS) {
      throw new Error('Mode A question cap exceeded');
    }
    session.questionsAsked += 1;
    session.updatedAt = Date.now();
    return session.questionsAsked;
  }

  appendHistory(session, entry) {
    session.history.push(entry);
    session.updatedAt = Date.now();
  }

  // --- Mode B Helpers ---

  getNextUnfilledSlot(session) {
    return MODE_B_SLOTS.find((slot) => session.slots[slot] === null) || null;
  }

  setModeBSlot(session, slotName, value, redactions = []) {
    if (!MODE_B_SLOTS.includes(slotName)) {
      throw new Error(`Unknown Mode B slot: ${slotName}`);
    }
    session.slots[slotName] = value;
    if (redactions.length > 0) {
      session.redactionsApplied = [...new Set([...session.redactionsApplied, ...redactions])];
    }
    session.updatedAt = Date.now();
  }

  setPendingPhoneConfirmation(session, candidatePhone, redactions = []) {
    session.candidatePhone = candidatePhone;
    session.awaitingPhoneConfirm = true;
    if (redactions.length > 0) {
      session.redactionsApplied = [...new Set([...session.redactionsApplied, ...redactions])];
    }
    session.updatedAt = Date.now();
  }

  resolvePhoneConfirmation(session, accepted) {
    if (!session.awaitingPhoneConfirm) return null;
    if (accepted && session.candidatePhone) {
      session.slots.scammerPhone = session.candidatePhone;
    } else {
      session.slots.scammerPhone = null;
    }
    const resolved = session.slots.scammerPhone;
    session.candidatePhone = null;
    session.awaitingPhoneConfirm = false;
    session.updatedAt = Date.now();
    return resolved;
  }
}

export const sessionStore = new SessionStore();
export { MAX_MODE_A_QUESTIONS };
