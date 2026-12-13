import test from 'node:test';
import assert from 'node:assert/strict';
import { endsSession, errorMessage } from './api';

test('a 401 on a normal call ends the session; a 401 from login or registration is just a wrong password', () => {
  assert.equal(endsSession(401, '/student/dashboard'), true);
  assert.equal(endsSession(401, '/courses/x/enroll'), true);
  assert.equal(endsSession(401, '/auth/login'), false);
  assert.equal(endsSession(401, '/auth/admin/login'), false);
  assert.equal(endsSession(401, '/auth/me'), false, 'the first "who am I" call is expected to be 401 for a visitor');
  assert.equal(endsSession(403, '/admin/users'), false, 'forbidden is not "signed out"');
  assert.equal(endsSession(500, '/x'), false);
});
test('error messages: the server wording wins; dead backends and big bodies get plain advice', () => {
  assert.equal(errorMessage(409, { error: 'You already applied.' }), 'You already applied.');
  assert.match(errorMessage(502, null), /backend is running/);
  assert.match(errorMessage(500, {}), /backend is running/);
  assert.match(errorMessage(413, null), /too large/);
  assert.match(errorMessage(429, null), /Too many requests/);
  assert.equal(errorMessage(404, null), 'Something went wrong. Try again.');
  assert.equal(errorMessage(400, { error: '' }), 'Something went wrong. Try again.');
});
