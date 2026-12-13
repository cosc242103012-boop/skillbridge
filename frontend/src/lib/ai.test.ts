import test from 'node:test';
import assert from 'node:assert/strict';
import { internalHref, providerNote, SUGGESTED_PROMPTS } from './ai';

test('assistant action links must stay on this site', () => {
  for (const ok of ['/student/recommendations', '/student/recommendations?role=data-analyst', '/jobs', '/courses/web-development', '/student/applications?tab=invitations']) assert.equal(internalHref(ok), ok, ok);
  for (const bad of ['https://evil.example', '//evil.example', 'javascript:alert(1)', 'jobs', '', '/a b', '/<script>', 'data:text/html,x']) assert.equal(internalHref(bad), null, bad);
});
test('suggested prompts are short enough to send as they are', () => { for (const p of SUGGESTED_PROMPTS) assert.ok(p.length > 5 && p.length < 80); });
test('students see a short, non-technical reason when built-in guidance replaces a provider answer', () => {
  assert.equal(providerNote(null), undefined); assert.equal(providerNote(undefined), undefined);
  assert.match(providerNote('circuit_open')!, /paused for a minute/); assert.match(providerNote('timeout')!, /took too long/); assert.match(providerNote('http')!, /could not answer/); assert.match(providerNote('network')!, /built-in guidance/);
  for (const c of ['circuit_open', 'timeout', 'http', 'network', 'bad_response']) assert.ok(!/https?:|key|HTTP \d|ECONN/i.test(providerNote(c)!), c);
});
