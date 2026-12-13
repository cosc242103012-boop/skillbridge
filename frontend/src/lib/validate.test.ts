import test from 'node:test';
import assert from 'node:assert/strict';
import { passwordIssues, passwordScore, validateLogin, validateRegister } from './validate';

test('login validation', () => {
  assert.deepEqual(validateLogin({ email: 'a@b.co', password: 'x' }), {});
  assert.ok(validateLogin({ email: 'nope', password: '' }).email && validateLogin({ email: 'nope', password: '' }).password);
});
test('register validation matches server password rules and employer company requirement', () => {
  const ok = { role: 'STUDENT' as const, fullName: 'Ana Khan', email: 'ana@x.co', password: 'Strong-pass-12' };
  assert.deepEqual(validateRegister(ok), {});
  assert.ok(validateRegister({ ...ok, password: 'short1' }).password);
  assert.ok(validateRegister({ ...ok, role: 'EMPLOYER' }).companyName);
  assert.deepEqual(validateRegister({ ...ok, role: 'EMPLOYER', companyName: 'Acme' }), {});
  assert.deepEqual(passwordIssues('abc'), ['At least 10 characters', 'A number']);
  assert.ok(passwordScore('Strong-pass-12') > passwordScore('abc'));
});

import { validateContact, validateNewPassword } from './validate';
test('contact form validation mirrors the server rules', () => {
  const ok = { name: 'Ayesha', email: 'a@b.co', subject: 'Hello', message: 'A real message here.' };
  assert.deepEqual(validateContact(ok), {});
  assert.deepEqual(Object.keys(validateContact({ name: 'A', email: 'nope', subject: 'x', message: 'short' })).sort(), ['email', 'message', 'name', 'subject']);
  assert.ok(validateContact({ ...ok, message: 'x'.repeat(2001) }).message);
});
test('new password needs the same rules as sign-up and a matching confirmation', () => {
  assert.deepEqual(validateNewPassword({ password: 'LongEnough123', confirm: 'LongEnough123' }), {});
  assert.ok(validateNewPassword({ password: 'short', confirm: 'short' }).password);
  assert.ok(validateNewPassword({ password: 'LongEnough123', confirm: 'Different123' }).confirm);
});
