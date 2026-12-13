import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loginSchema, registerSchema } from '../lib/validation';
import { opportunityCreateSchema, applicationInputSchema } from '../lib/opportunitySchema';
import { chatInputSchema } from '../lib/aiSchema';

// scripts/e2e-api.mjs runs against the real stack on the user's machine. These tests prove the request bodies it sends are accepted
// by the backend's real validation (so a failure there means a real problem, not a mistake in the script), and that the invalid
// bodies it sends on purpose are in fact rejected.
const script = fs.readFileSync(path.resolve(__dirname, '../../../scripts/e2e-api.mjs'), 'utf8');

test('e2e script: valid bodies are accepted by the real schemas', () => {
  assert.ok(loginSchema.safeParse({ email: 'student@skillbridge.local', password: 'x' }).success, 'login body (a .local demo address must be accepted)');
  assert.ok(registerSchema.safeParse({ role: 'STUDENT', fullName: 'E2E Test Student', email: 'e2e-1234567@example.com', password: 'E2e-0123456789abcdef01234567-Aa1' }).success, 'registration body (random-password format used by the script)');
  const listing = { type: 'INTERNSHIP', title: 'E2E smoke test internship', category: 'Engineering', location: 'Remote', workMode: 'REMOTE',
    description: 'Automated end-to-end smoke listing created by scripts/e2e-api.mjs. It is closed again at the end of the run and can be ignored.', requirements: [], skills: ['JavaScript'], durationWeeks: 4, status: 'OPEN' };
  const r = opportunityCreateSchema.safeParse(listing); assert.ok(r.success, JSON.stringify(r.success ? '' : r.error.flatten()));
  assert.ok(applicationInputSchema.safeParse({ coverLetter: 'E2E smoke application.', sharePortfolio: false }).success);
  assert.ok(chatInputSchema.safeParse({ message: 'What should I learn next?' }).success, 'AI chat body');
});

test('e2e script: the bodies it expects to be rejected really are', () => {
  assert.equal(registerSchema.safeParse({ role: 'STUDENT', fullName: 'Weak Pass', email: 'weak-1@example.com', password: 'short' }).success, false);
  assert.equal(opportunityCreateSchema.safeParse({ type: 'INTERNSHIP', title: 'x', category: 'Engineering', location: 'Remote', description: 'y'.repeat(60), durationWeeks: 4 }).success, false);
});

test('e2e script: the literal bodies in the script match what this test validates (no silent drift)', () => {
  assert.ok(script.includes("title: 'E2E smoke test internship'") && script.includes("durationWeeks: 4"));
  assert.ok(script.includes("randomBytes(12).toString('hex')") && script.includes("-Aa1`"), 'the registration password is random per run');
  assert.ok(!/password: 'E2e-test-pass/.test(script), 'no fixed password for the test account remains');
  assert.ok(script.includes("message: 'What should I learn next?'"));
});
