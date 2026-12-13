import { hashToken } from '../lib/crypto';
import type { AdminUserRepo, AuditEntry, ResetTokenRecord } from '../services/adminUserService';
import type { ContactRepo, ContactRow, ContactStatus } from '../services/contactService';
import type { AuditRow, SettingsRepo } from '../services/settingsService';
import type { Role } from '../services/authService';
import { MemoryRepo } from './memoryRepo';

export class MemoryAdminRepo extends MemoryRepo implements AdminUserRepo {
  tokens: { id: string; userId: string; tokenHash: string; expiresAt: Date; usedAt: Date | null; createdById: string | null }[] = [];
  auditLog: AuditEntry[] = [];
  private t = 0;
  async findById(id: string) { return this.users.get(id) ?? null; }
  async setRole(id: string, role: Role) { this.users.get(id)!.role = role; }
  async countActiveAdmins() { return [...this.users.values()].filter((u) => u.role === 'ADMIN' && u.status === 'ACTIVE').length; }
  async revokeSessions(userId: string) { for (const [h, s] of this.sessions) if (s.userId === userId) this.sessions.delete(h); }
  async createResetToken(x: { userId: string; tokenHash: string; expiresAt: Date; createdById: string | null }) { this.tokens.push({ id: `t${++this.t}`, usedAt: null, ...x }); }
  async findResetToken(tokenHash: string): Promise<ResetTokenRecord | null> {
    const t = this.tokens.find((x) => x.tokenHash === tokenHash);
    return t ? { id: t.id, userId: t.userId, expiresAt: t.expiresAt, usedAt: t.usedAt, user: this.users.get(t.userId)! } : null;
  }
  async consumeResetToken(tokenId: string, userId: string, passwordHash: string, now: Date) {
    const t = this.tokens.find((x) => x.id === tokenId);
    if (!t || t.usedAt || t.expiresAt <= now) return false;
    t.usedAt = now; const u = this.users.get(userId)!; u.passwordHash = passwordHash; u.failedLogins = 0; u.lockedUntil = null; u.mustVerifyEmail = false; u.emailVerifiedAt ??= now;
    await this.revokeSessions(userId);
    for (const o of this.tokens) if (o.userId === userId && !o.usedAt) o.usedAt = now;
    return true;
  }
  async audit(e: AuditEntry) { this.auditLog.push(e); }
  hasRawToken(raw: string) { return JSON.stringify(this.tokens).includes(raw); }
  hashOf(raw: string) { return hashToken(raw); }
}

export class MemorySettingsRepo implements SettingsRepo {
  data: Record<string, string> = {}; log: AuditEntry[] = [];
  async getAll() { return { ...this.data }; }
  async setMany(e: Record<string, string>) { Object.assign(this.data, e); }
  async audit(e: AuditEntry) { this.log.push(e); }
  async recentAudit(limit: number): Promise<AuditRow[]> { return this.log.slice(-limit).map((e, i) => ({ id: String(i), action: e.action, actorName: null, targetType: null, targetId: null, detail: e.detail ?? null, createdAt: new Date() })); }
}

export class MemoryContactRepo implements ContactRepo {
  rows: ContactRow[] = []; notes: { userId: string; title: string; link: string }[] = []; admins = ['a1', 'a2'];
  async create(d: { name: string; email: string; subject: string; message: string }) { const id = `m${this.rows.length + 1}`; this.rows.push({ id, ...d, status: 'NEW', createdAt: new Date(), handledAt: null }); return { id }; }
  async adminIds() { return this.admins; }
  async notify(userId: string, n: { title: string; link: string }) { this.notes.push({ userId, title: n.title, link: n.link }); }
  async list(f: { status?: ContactStatus; page: number; pageSize: number }) { const all = this.rows.filter((r) => !f.status || r.status === f.status); return { items: all.slice((f.page - 1) * f.pageSize, f.page * f.pageSize), total: all.length }; }
  async setStatus(id: string, status: ContactStatus) { const r = this.rows.find((x) => x.id === id); if (!r) return false; r.status = status; return true; }
  async countNew() { return this.rows.filter((r) => r.status === 'NEW').length; }
}
