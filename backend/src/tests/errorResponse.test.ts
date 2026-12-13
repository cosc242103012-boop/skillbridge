import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { AppError } from '../lib/errors';
import { errorResponse, listenErrorMessage } from '../lib/errorResponse';

test('errors: validation problems are 400 with field messages and are not logged as faults', () => {
  const r = z.object({ email: z.string().email('Enter a valid email address.') }).safeParse({ email: 'x' });
  const out = errorResponse((r as { error: z.ZodError }).error);
  assert.equal(out.status, 400); assert.deepEqual((out.body.fields as Record<string, string[]>).email, ['Enter a valid email address.']); assert.equal(out.log, false);
});
test('errors: AppError keeps its status, message, fields and code; only 5xx are logged', () => {
  const o = errorResponse(new AppError(409, 'Already applied.', { x: ['y'] }, 'DUP')); assert.deepEqual([o.status, o.body.error, o.body.code, o.log], [409, 'Already applied.', 'DUP', false]);
  assert.equal(errorResponse(new AppError(503, 'Down')).log, true);
});
test('errors: unreadable JSON is a 400 and an oversized body is a 413, never a 500', () => {
  const bad = Object.assign(new SyntaxError('Unexpected token } in JSON'), { type: 'entity.parse.failed', status: 400 });
  const a = errorResponse(bad); assert.equal(a.status, 400); assert.equal(a.log, false); assert.ok(!JSON.stringify(a.body).includes('Unexpected token'), 'parser internals are not echoed');
  const big = Object.assign(new Error('request entity too large'), { type: 'entity.too.large', status: 413 });
  assert.equal(errorResponse(big).status, 413);
  assert.equal(errorResponse(Object.assign(new Error('x'), { type: 'encoding.unsupported' })).status, 400);
});
test('errors: an unexpected error is a generic 500 that never leaks its message; a unique-constraint race is a 409', () => {
  const o = errorResponse(new Error('connect ECONNREFUSED 127.0.0.1:5432 password=hunter2')); assert.equal(o.status, 500); assert.equal(o.body.error, 'Internal server error'); assert.ok(!JSON.stringify(o.body).includes('hunter2')); assert.equal(o.log, true);
  assert.equal(errorResponse(Object.assign(new Error('dup'), { code: 'P2002' })).status, 409);
  assert.equal(errorResponse(null).status, 500); assert.equal(errorResponse('boom').status, 500); assert.equal(errorResponse(undefined).status, 500);
});
test('listen errors: a busy port and a blocked port get plain-language advice; others are not swallowed', () => {
  assert.match(listenErrorMessage({ code: 'EADDRINUSE' }, 4000)!, /Port 4000 is already in use/);
  assert.match(listenErrorMessage({ code: 'EACCES' }, 80)!, /PORT in backend\/\.env/);
  assert.equal(listenErrorMessage({ code: 'EOTHER' }, 4000), null); assert.equal(listenErrorMessage(null, 4000), null);
});
