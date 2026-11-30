import { randomBytes } from "node:crypto";

// Admin sessions live in this process only. The browser holds an opaque,
// httpOnly session id; the app backend's admin JWT never reaches page
// scripts. Restarting the gateway signs everyone out, which is acceptable for
// a small admin team.
export class SessionStore {
  constructor(ttlMs) {
    this.ttlMs = ttlMs;
    this.sessions = new Map();
  }

  create({ token, username }) {
    const id = randomBytes(32).toString("base64url");
    const csrf = randomBytes(24).toString("base64url");
    this.sessions.set(id, { token, username, csrf, expiresAt: Date.now() + this.ttlMs });
    this.sweep();
    return { id, csrf };
  }

  get(id) {
    if (!id) return null;
    const session = this.sessions.get(id);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(id);
      return null;
    }
    return session;
  }

  destroy(id) {
    this.sessions.delete(id);
  }

  sweep() {
    const now = Date.now();
    for (const [id, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(id);
    }
  }
}
