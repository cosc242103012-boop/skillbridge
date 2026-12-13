import test from 'node:test';
import assert from 'node:assert/strict';
import { adminUserStatusSchema, employerProfileSchema, loginSchema, registerSchema, studentProfileSchema } from '../lib/validation';

const base = { email: '  Ana@Example.COM ', password: 'Strong-pass-12', fullName: 'Ana Khan' };
test('student registration normalises email and accepts a strong password', () => {
  const r = registerSchema.parse({ ...base, role: 'STUDENT' });
  assert.equal(r.email, 'ana@example.com');
});
test('employer registration requires a company name', () => {
  assert.equal(registerSchema.safeParse({ ...base, role: 'EMPLOYER' }).success, false);
  assert.equal(registerSchema.safeParse({ ...base, role: 'EMPLOYER', companyName: 'Acme' }).success, true);
});
test('admin role cannot be self-registered', () => { assert.equal(registerSchema.safeParse({ ...base, role: 'ADMIN' }).success, false); });
test('weak passwords are rejected', () => {
  for (const password of ['short1', 'allletterslong', '1234567890123']) assert.equal(registerSchema.safeParse({ ...base, password, role: 'STUDENT' }).success, false, password);
});
test('invalid email and extra-long input rejected', () => {
  assert.equal(registerSchema.safeParse({ ...base, email: 'nope', role: 'STUDENT' }).success, false);
  assert.equal(loginSchema.safeParse({ email: 'a@b.co', password: 'x'.repeat(200) }).success, false);
});
test('profile schemas turn empty strings into null and validate URLs', () => {
  assert.equal(studentProfileSchema.parse({ headline: '' }).headline, null);
  assert.equal(studentProfileSchema.safeParse({ githubUrl: 'not a url' }).success, false);
  assert.equal(employerProfileSchema.parse({ website: '' }).website, null);
});
test('admin status only allows ACTIVE or SUSPENDED', () => {
  assert.equal(adminUserStatusSchema.safeParse({ status: 'ADMIN' }).success, false);
  assert.equal(adminUserStatusSchema.safeParse({ status: 'SUSPENDED' }).success, true);
});
