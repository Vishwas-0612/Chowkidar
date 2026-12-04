import crypto from 'node:crypto';

const DEFAULT_TTL_MS = 30 * 60 * 1000;
const MAX_MODE_A_QUESTIONS = 2;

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
    const session = {
      id,
      mode,
      questionsAsked: 0,
      history: [],
      createdAt: now,
      updatedAt: now,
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

  /**
   * Hard-enforces Mode A's maximum 2 clarifying questions invariant.
   */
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
}

export const sessionStore = new SessionStore();
export { MAX_MODE_A_QUESTIONS };
