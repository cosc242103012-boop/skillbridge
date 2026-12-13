import test from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../lib/errors';
import { hashPassword } from '../lib/crypto';
import { defaultConfig, login, logout, register, resolveSession, type AuthConfig } from '../services/authService';
import { createAuth, hasRole, originGuard, SESSION_COOKIE, sessionCookieOptions, type ReqLike, type ResLike } from '../middleware/authCore';
import { MemoryRepo } from './memoryRepo';

let clock = new Date('2026-01-01T00:00:00Z');
const cfg = (): AuthConfig => ({ ...defaultConfig(7), now: () => clock });
const student = { role: 'STUDENT' as const, email: 'stu@example.com', password: 'Strong-pass-12', fullName: 'Stu Dent' };
const employer = { role: 'EMPLOYER' as const, email: 'emp@example.com', password: 'Strong-pass-12', fullName: 'Em Ployer', companyName: 'Acme' };
const fail = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e as AppError; } assert.fail('expected rejection'); };

test('student and employer registration create users, profiles and sessions', async () => {
  const repo = new MemoryRepo();
  const s = await register(repo, cfg(), student); const e = await register(repo, cfg(), employer);
  assert.equal(s.user.role, 'STUDENT'); assert.equal(e.user.role, 'EMPLOYER');
  assert.equal(repo.profiles.find((p) => p.userId === e.user.id)?.companyName, 'Acme');
  assert.notEqual(repo.users.get(s.user.id)!.passwordHash, student.password);
  assert.equal(repo.sessions.size, 2);
  assert.ok(!JSON.stringify([...repo.sessions.keys()]).includes(s.token), 'raw token must not be stored');
});
test('duplicate email is rejected with 409', async () => {
  const repo = new MemoryRepo(); await register(repo, cfg(), student);
  assert.equal((await fail(register(repo, cfg(), student))).status, 409);
});
test('login succeeds, wrong password and unknown email give the same generic 401', async () => {
  const repo = new MemoryRepo(); await register(repo, cfg(), student);
  assert.equal((await login(repo, cfg(), { email: student.email, password: student.password }, ['STUDENT', 'EMPLOYER'])).user.email, student.email);
  const bad = await fail(login(repo, cfg(), { email: student.email, password: 'wrong-password-1' }, ['STUDENT']));
  const unknown = await fail(login(repo, cfg(), { email: 'nobody@example.com', password: 'wrong-password-1' }, ['STUDENT']));
  assert.equal(bad.status, 401); assert.equal(unknown.status, 401); assert.equal(bad.message, unknown.message);
});
test('account locks after 5 failures, then unlocks after the lock period', async () => {
  const repo = new MemoryRepo(); await register(repo, cfg(), student);
  for (let i = 0; i < 5; i++) await fail(login(repo, cfg(), { email: student.email, password: 'wrong-password-1' }, ['STUDENT']));
  assert.equal((await fail(login(repo, cfg(), { email: student.email, password: student.password }, ['STUDENT']))).status, 429);
  clock = new Date(clock.getTime() + 16 * 60_000);
  assert.ok((await login(repo, cfg(), { email: student.email, password: student.password }, ['STUDENT'])).token);
  clock = new Date('2026-01-01T00:00:00Z');
});
test('admin cannot sign in through the student portal, and students cannot sign in as admin', async () => {
  const repo = new MemoryRepo();
  await repo.createUser({ email: 'admin@example.com', passwordHash: await hashPassword('Admin-pass-12345'), fullName: 'Admin', role: 'ADMIN' });
  await register(repo, cfg(), student);
  assert.equal((await fail(login(repo, cfg(), { email: 'admin@example.com', password: 'Admin-pass-12345' }, ['STUDENT', 'EMPLOYER']))).status, 401);
  assert.equal((await login(repo, cfg(), { email: 'admin@example.com', password: 'Admin-pass-12345' }, ['ADMIN'])).user.role, 'ADMIN');
  assert.equal((await fail(login(repo, cfg(), { email: student.email, password: student.password }, ['ADMIN']))).status, 401);
});
test('suspended accounts cannot log in and existing sessions stop working', async () => {
  const repo = new MemoryRepo(); const r = await register(repo, cfg(), student);
  repo.users.get(r.user.id)!.status = 'SUSPENDED';
  assert.equal((await fail(login(repo, cfg(), { email: student.email, password: student.password }, ['STUDENT']))).status, 403);
  assert.equal(await resolveSession(repo, cfg(), r.token), null);
});
test('sessions resolve, expire after the TTL, and are revoked on logout', async () => {
  const repo = new MemoryRepo(); const r = await register(repo, cfg(), student);
  assert.equal((await resolveSession(repo, cfg(), r.token))?.id, r.user.id);
  assert.equal(await resolveSession(repo, cfg(), 'forged-token'), null);
  await logout(repo, r.token); assert.equal(await resolveSession(repo, cfg(), r.token), null);
  const r2 = await login(repo, cfg(), { email: student.email, password: student.password }, ['STUDENT']);
  clock = new Date(clock.getTime() + 8 * 86_400_000);
  assert.equal(await resolveSession(repo, cfg(), r2.token), null); assert.equal(repo.sessions.size, 0);
  clock = new Date('2026-01-01T00:00:00Z');
});

// ── role-based authorization middleware ──
function run(mw: (q: ReqLike, s: ResLike, n: (e?: unknown) => void) => unknown, req: ReqLike) {
  const out = { status: 0, body: undefined as unknown, nexted: false };
  const res: ResLike = { status(c) { out.status = c; return res; }, json(b) { out.body = b; return res; } };
  return Promise.resolve(mw(req, res, () => { out.nexted = true; })).then(() => out);
}
test('requireRole: 401 without session, 403 for wrong role, passes for right role', async () => {
  const repo = new MemoryRepo(); const s = await register(repo, cfg(), student); const e = await register(repo, cfg(), employer);
  const auth = createAuth(repo, cfg());
  const asStudent: ReqLike = { cookies: { [SESSION_COOKIE]: s.token } }; await auth.authenticate(asStudent, {} as ResLike, () => {});
  const asEmployer: ReqLike = { cookies: { [SESSION_COOKIE]: e.token } }; await auth.authenticate(asEmployer, {} as ResLike, () => {});
  const anon: ReqLike = { cookies: {} }; await auth.authenticate(anon, {} as ResLike, () => {});
  assert.equal((await run(auth.requireRole('ADMIN'), anon)).status, 401);
  assert.equal((await run(auth.requireRole('ADMIN'), asStudent)).status, 403);
  assert.equal((await run(auth.requireRole('ADMIN'), asEmployer)).status, 403);
  assert.equal((await run(auth.requireRole('EMPLOYER'), asStudent)).status, 403);
  assert.equal((await run(auth.requireRole('STUDENT'), asStudent)).nexted, true);
  assert.equal((await run(auth.requireRole('STUDENT', 'EMPLOYER'), asEmployer)).nexted, true);
  assert.equal(hasRole(undefined, ['ADMIN']), false);
});
test('originGuard blocks cross-origin state-changing requests but allows GET', async () => {
  const g = originGuard('http://localhost:5173');
  assert.equal((await run(g, { method: 'POST', headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await run(g, { method: 'POST', headers: {} })).status, 403);
  assert.equal((await run(g, { method: 'POST', headers: { origin: 'http://localhost:5173' } })).nexted, true);
  assert.equal((await run(g, { method: 'GET', headers: {} })).nexted, true);
});
test('session cookie is httpOnly, SameSite=Lax, and Secure when asked', () => {
  const o = sessionCookieOptions(true, new Date()); assert.equal(o.httpOnly, true); assert.equal(o.sameSite, 'lax'); assert.equal(o.secure, true);
});
