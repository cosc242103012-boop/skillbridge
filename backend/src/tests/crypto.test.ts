import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, hashToken, newSessionToken, verifyPassword } from '../lib/crypto';

test('hash is salted and verifies the right password only', async () => {
  const a = await hashPassword('Correct-horse-9'), b = await hashPassword('Correct-horse-9');
  assert.notEqual(a, b);
  assert.ok(a.startsWith('scrypt$'));
  assert.equal(await verifyPassword('Correct-horse-9', a), true);
  assert.equal(await verifyPassword('correct-horse-9', a), false);
  assert.equal(await verifyPassword('x', 'garbage'), false);
});
test('session tokens are unique, long, and hashed deterministically', () => {
  const t1 = newSessionToken(), t2 = newSessionToken();
  assert.notEqual(t1, t2); assert.ok(t1.length >= 43);
  assert.equal(hashToken(t1), hashToken(t1)); assert.notEqual(hashToken(t1), t1);
});
