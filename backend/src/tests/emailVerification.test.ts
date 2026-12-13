import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMailer } from '../lib/mailer';
import { hashToken } from '../lib/crypto';
import { createAccount, defaultConfig, login, register } from '../services/authService';
import { RESEND_COOLDOWN_SECONDS, VERIFY_LINK_HOURS, checkVerifyToken, fireAndForget, resendVerification, startVerification, verificationRequired, verifyEmail, type EmailVerifyRepo, type VerifyTokenRecord } from '../services/emailVerificationService';
import { adminCreateUser, resetPassword } from '../services/adminUserService';
import { assertRegistrationOpen, getSettings, updateSettings } from '../services/settingsService';
import { MemoryAdminRepo, MemorySettingsRepo } from './phase9Memory';

const cfg = defaultConfig(); const NOW = new Date('2026-12-01T10:00:00Z'); const run = (j: () => Promise<void>) => j();
class VRepo extends MemoryAdminRepo implements EmailVerifyRepo {
  vt: { id: string; userId: string; tokenHash: string; expiresAt: Date; usedAt: Date | null; createdAt: Date }[] = []; private k = 0;
  async latestTokenAt(userId: string) { const l = this.vt.filter((t) => t.userId === userId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]; return l?.createdAt ?? null; }
  async createToken(t: { userId: string; tokenHash: string; expiresAt: Date }) { this.vt.push({ id: `v${++this.k}`, usedAt: null, createdAt: this.clock, ...t }); }
  async findToken(h: string): Promise<VerifyTokenRecord | null> { const t = this.vt.find((x) => x.tokenHash === h); return t ? { id: t.id, userId: t.userId, expiresAt: t.expiresAt, usedAt: t.usedAt, user: this.users.get(t.userId)! } : null; }
  async consumeToken(id: string, userId: string, now: Date) {
    const t = this.vt.find((x) => x.id === id); if (!t || t.usedAt || t.expiresAt <= now) return false;
    t.usedAt = now; const u = this.users.get(userId)!; u.emailVerifiedAt = now; u.mustVerifyEmail = false; for (const o of this.vt) if (o.userId === userId && !o.usedAt) o.usedAt = now; return true;
  }
  clock = NOW;
}
const sentMail = () => { const sent: { to: string; subject: string; text: string }[] = []; return { sent, mailer: { driver: 't', configured: true, async send(m: any) { sent.push(m); } } }; };
const tokenIn = (text: string) => decodeURIComponent(/token=([^\s&]+)/.exec(text)![1]);
const input = { role: 'STUDENT' as const, email: 'new@x.test', password: 'Password123', fullName: 'New Student' };

test('verification is enforced only when switched on AND email can be delivered', () => {
  assert.equal(verificationRequired(true, { configured: true }), true);
  assert.equal(verificationRequired(true, { configured: false }), false, 'without email nobody could ever verify, so it is not enforced');
  assert.equal(verificationRequired(false, { configured: true }), false);
});

test('flow: sign-up creates a flagged account, login is refused until the emailed link is confirmed', async () => {
  const repo = new VRepo(); const { sent, mailer } = sentMail();
  const user = await createAccount(repo, input, true);
  assert.equal(user.mustVerifyEmail, true); assert.equal(repo.sessions.size, 0, 'no session is created at sign-up');
  assert.deepEqual(await startVerification(repo, mailer, user, 'https://sb.test/', { now: NOW }), { sent: true });
  assert.equal(sent.length, 1); assert.equal(sent[0].to, 'new@x.test'); assert.ok(sent[0].text.includes('https://sb.test/verify-email?token='));
  const raw = tokenIn(sent[0].text);
  assert.equal(JSON.stringify(repo.vt).includes(raw), false, 'raw token is never stored'); assert.ok(repo.vt.some((t) => t.tokenHash === hashToken(raw)));
  assert.equal(repo.vt[0].expiresAt.getTime() - NOW.getTime(), VERIFY_LINK_HOURS * 3_600_000);
  await assert.rejects(login(repo, cfg, { email: 'new@x.test', password: 'Password123' }, ['STUDENT']), (e: any) => e.status === 403 && e.code === 'EMAIL_NOT_VERIFIED');
  await assert.rejects(login(repo, cfg, { email: 'new@x.test', password: 'WrongPassword1' }, ['STUDENT']), (e: any) => e.status === 401 && !e.code, 'a wrong password must not reveal the account state');
  assert.equal(await checkVerifyToken(repo, raw, { now: NOW }), true);
  assert.deepEqual(await verifyEmail(repo, raw, { now: NOW }), { ok: true });
  assert.ok(repo.users.get(user.id)!.emailVerifiedAt); assert.equal(repo.users.get(user.id)!.mustVerifyEmail, false);
  assert.ok(await login(repo, cfg, { email: 'new@x.test', password: 'Password123' }, ['STUDENT']), 'login works after verification');
  assert.ok(repo.auditLog.some((e) => e.action === 'user.email_verified'));
});

test('links are single-use, expire, and garbage is rejected identically', async () => {
  const repo = new VRepo(); const { sent, mailer } = sentMail(); const user = await createAccount(repo, input, true);
  await startVerification(repo, mailer, user, 'https://sb.test', { now: NOW }); const raw = tokenIn(sent[0].text);
  await assert.rejects(verifyEmail(repo, raw, { now: new Date(NOW.getTime() + 25 * 3_600_000) }), (e: any) => e.status === 400);
  await verifyEmail(repo, raw, { now: NOW });
  await assert.rejects(verifyEmail(repo, raw, { now: NOW }), /invalid or has expired/);
  await assert.rejects(verifyEmail(repo, 'x'.repeat(43), { now: NOW }), /invalid or has expired/);
  assert.equal(await checkVerifyToken(repo, raw, { now: NOW }), false);
});

test('resend: generic answer, only for active unverified flagged accounts, with a cooldown', async () => {
  const repo = new VRepo(); const { sent, mailer } = sentMail();
  const flagged = await createAccount(repo, input, true); await register(repo, cfg, { ...input, email: 'old@x.test' }); // second account is not flagged
  const off = createMailer({ driver: 'none' });
  assert.deepEqual(await resendVerification(repo, off, 'new@x.test', 'https://sb.test', { now: NOW, background: run }), { emailed: false });
  const a = await resendVerification(repo, mailer, 'new@x.test', 'https://sb.test', { now: NOW, background: run });
  const b = await resendVerification(repo, mailer, 'nobody@x.test', 'https://sb.test', { now: NOW, background: run });
  const c = await resendVerification(repo, mailer, 'old@x.test', 'https://sb.test', { now: NOW, background: run });
  assert.deepEqual(a, b); assert.deepEqual(a, c); assert.equal(sent.length, 1, 'mail only for the flagged unverified account');
  repo.clock = NOW; await resendVerification(repo, mailer, 'new@x.test', 'https://sb.test', { now: new Date(NOW.getTime() + (RESEND_COOLDOWN_SECONDS - 5) * 1000), background: run });
  assert.equal(sent.length, 1, 'inside the cooldown no second mail is sent');
  await resendVerification(repo, mailer, 'new@x.test', 'https://sb.test', { now: new Date(NOW.getTime() + (RESEND_COOLDOWN_SECONDS + 5) * 1000), background: run });
  assert.equal(sent.length, 2, 'after the cooldown a new link is sent');
  repo.users.get(flagged.id)!.status = 'SUSPENDED'; await resendVerification(repo, mailer, 'new@x.test', 'https://sb.test', { now: new Date(NOW.getTime() + 600_000), background: run }); assert.equal(sent.length, 2, 'suspended accounts get nothing');
});

test('delivery failures are logged, never shown; the default background runner swallows errors', async () => {
  const repo = new VRepo(); const user = await createAccount(repo, input, true); const logs: string[] = [];
  const bad = { driver: 't', configured: true, async send() { throw new Error('smtp down'); } };
  assert.deepEqual(await startVerification(repo, bad, user, 'https://sb.test', { now: NOW, log: (s) => logs.push(s) }), { sent: false }); assert.match(logs[0], /smtp down/);
  const errs: string[] = []; fireAndForget((s) => errs.push(s))(async () => { throw new Error('boom'); }); await new Promise((r) => setTimeout(r, 10)); assert.match(errs[0], /boom/);
});

test('timing: the default runner returns before the job finishes (response time does not depend on whether mail is sent)', async () => {
  const repo = new VRepo(); await createAccount(repo, input, true); let finished = false;
  const slow = { driver: 't', configured: true, async send() { await new Promise((r) => setTimeout(r, 60)); finished = true; } };
  const t0 = Date.now(); await resendVerification(repo, slow, 'new@x.test', 'https://sb.test', { now: NOW });
  assert.ok(Date.now() - t0 < 40, 'answer is not delayed by the slow mail'); assert.equal(finished, false); await new Promise((r) => setTimeout(r, 120)); assert.equal(finished, true);
});

test('password reset also verifies a flagged account; admin-created accounts are never flagged', async () => {
  const repo = new VRepo(); const user = await createAccount(repo, input, true);
  const admin = (await register(repo, cfg, { ...input, email: 'a@x.test' })).user; repo.users.get(admin.id)!.role = 'ADMIN';
  const link = await adminCreateUser(repo, { ...admin, role: 'ADMIN' }, { role: 'STUDENT', email: 'made@x.test', fullName: 'Made By Admin' });
  assert.equal(repo.users.get(link.user.id)!.mustVerifyEmail, false);
  const { adminIssueResetLink } = await import('../services/adminUserService'); const r = await adminIssueResetLink(repo, { ...admin, role: 'ADMIN' }, user.id, { now: NOW });
  await resetPassword(repo, r.token, 'BrandNewPass99', { now: NOW });
  assert.equal(repo.users.get(user.id)!.mustVerifyEmail, false); assert.ok(repo.users.get(user.id)!.emailVerifiedAt);
  assert.ok(await login(repo, cfg, { email: 'new@x.test', password: 'BrandNewPass99' }, ['STUDENT']));
});

test('settings: the switch defaults to off, is audited, and existing unflagged users are never locked out by turning it on', async () => {
  const s = new MemorySettingsRepo(); assert.equal((await getSettings(s)).requireEmailVerification, false);
  const r = await updateSettings(s, 'admin1', { ...(await getSettings(s)), requireEmailVerification: true }); assert.deepEqual(r.changed, ['requireEmailVerification']); assert.equal((await getSettings(s)).requireEmailVerification, true);
  assert.doesNotThrow(() => assertRegistrationOpen(await_(s), 'STUDENT'));
  const repo = new VRepo(); await register(repo, cfg, { ...input, email: 'before@x.test' }); // registered before the switch: not flagged
  assert.ok(await login(repo, cfg, { email: 'before@x.test', password: 'Password123' }, ['STUDENT']));
});
function await_(s: MemorySettingsRepo) { return { studentRegistration: true, employerRegistration: true, contactForm: true, requireEmailVerification: true, announcement: '' }; }
