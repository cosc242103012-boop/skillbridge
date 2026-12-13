import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { adminCreateUserSchema, adminRoleSchema, contactSchema, forgotPasswordSchema, registerSchema, resendVerificationSchema, resetPasswordSchema, verifyEmailSchema } from '../lib/validation';
import { settingsInputSchema } from '../services/settingsService';

// fixtures/frontend-requests.json holds the request bodies the REAL React components produced when driven in Chromium
// (see TESTING_REPORT.md, "browser harness"). Feeding them through the REAL backend validators proves the two layers agree
// on field names and rules. Regenerate the fixture when a form changes.
const sent: { method: string; path: string; body: any }[] = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/frontend-requests.json'), 'utf8'));
const find = (method: string, p: string) => { const r = sent.find((s) => s.method === method && s.path === p); assert.ok(r, `fixture missing for ${method} ${p}`); return r!.body; };

test('contract: Contact form body is accepted by contactSchema (and the honeypot stays empty)', () => {
  const body = find('POST', '/contact'); const r = contactSchema.safeParse(body); assert.ok(r.success, JSON.stringify((r as any).error?.issues));
  assert.equal(body.website, '');
});
test('contract: forgot / reset password bodies match the server schemas', () => {
  assert.ok(forgotPasswordSchema.safeParse(find('POST', '/auth/forgot-password')).success);
  const r = resetPasswordSchema.safeParse(find('POST', '/auth/reset-password')); assert.ok(r.success, JSON.stringify((r as any).error?.issues));
});
test('contract: admin create-user body is accepted, has a company for employers, and carries no password', () => {
  const body = find('POST', '/admin/users'); const r = adminCreateUserSchema.safeParse(body); assert.ok(r.success, JSON.stringify((r as any).error?.issues));
  assert.equal('password' in body, false); assert.equal(body.role, 'EMPLOYER'); assert.ok(body.companyName);
});
test('contract: role change and settings bodies match the server schemas', () => {
  assert.ok(adminRoleSchema.safeParse(find('PATCH', '/admin/users/u1/role')).success);
  const s = settingsInputSchema.safeParse(find('PUT', '/admin/settings')); assert.ok(s.success, JSON.stringify((s as any).error?.issues));
  assert.deepEqual(Object.keys(find('PUT', '/admin/settings')).sort(), ['announcement', 'contactForm', 'employerRegistration', 'requireEmailVerification', 'studentRegistration']);
});
test('contract: reset-link request has no body (the user id is in the URL)', () => { assert.equal(sent.find((s) => /\/reset-link$/.test(s.path))!.body, null); });

test('contract: registration, resend-verification and verify-email bodies match the server schemas', () => {
  const reg = sent.find((x) => x.method === 'POST' && x.path === '/auth/register'); assert.ok(reg, 'register fixture');
  const r = registerSchema.safeParse(reg!.body); assert.ok(r.success, JSON.stringify((r as any).error?.issues));
  const resend = find('POST', '/auth/resend-verification'); assert.ok(resendVerificationSchema.safeParse(resend).success); assert.deepEqual(Object.keys(resend), ['email']);
  const v = verifyEmailSchema.safeParse(find('POST', '/auth/verify-email')); assert.ok(v.success, JSON.stringify((v as any).error?.issues));
});
