import type { AuthRepo, NewUser, SessionRecord, UserRecord } from '../services/authService';

export class MemoryRepo implements AuthRepo {
  users = new Map<string, UserRecord>();
  sessions = new Map<string, { userId: string; expiresAt: Date }>();
  profiles: { userId: string; kind: string; companyName?: string }[] = [];
  private n = 0;
  async findUserByEmail(email: string) { return [...this.users.values()].find((u) => u.email === email) ?? null; }
  async createUser(d: NewUser) {
    const u: UserRecord = { id: `u${++this.n}`, email: d.email, passwordHash: d.passwordHash, fullName: d.fullName, role: d.role, status: 'ACTIVE', failedLogins: 0, lockedUntil: null, mustVerifyEmail: d.mustVerifyEmail ?? false, emailVerifiedAt: null };
    this.users.set(u.id, u); this.profiles.push({ userId: u.id, kind: d.role, companyName: d.companyName }); return u;
  }
  async recordLoginFailure(id: string, failed: number, lock: Date | null) { const u = this.users.get(id)!; u.failedLogins = failed; u.lockedUntil = lock; }
  async recordLoginSuccess(id: string) { const u = this.users.get(id)!; u.failedLogins = 0; u.lockedUntil = null; }
  async createSession(s: { userId: string; tokenHash: string; expiresAt: Date }) { this.sessions.set(s.tokenHash, { userId: s.userId, expiresAt: s.expiresAt }); }
  async findSession(h: string): Promise<SessionRecord | null> { const s = this.sessions.get(h); return s ? { ...s, user: this.users.get(s.userId)! } : null; }
  async deleteSession(h: string) { this.sessions.delete(h); }
}
