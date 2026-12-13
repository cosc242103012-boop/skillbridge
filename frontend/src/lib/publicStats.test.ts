import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedLoader, statTiles } from './publicStats';

test('sharedLoader: one request is shared, failures are retried, reset refetches', async () => {
  let calls = 0, fail = true;
  const l = sharedLoader(async () => { calls++; if (fail) throw new Error('down'); return calls; });
  await assert.rejects(l.load(), /down/); assert.equal(calls, 1);
  fail = false;
  assert.equal(await l.load(), 2, 'a failed attempt is not cached'); assert.equal(await l.load(), 2); assert.equal(calls, 2);
  l.reset(); assert.equal(await l.load(), 3);
});
test('statTiles: shows the real values (including zero) with correct singular/plural labels', () => {
  const t = statTiles({ learners: 1, courses: 12, lessons: 104, openOpportunities: 0, certificates: 0, assessments: 8, generatedAt: '' });
  assert.deepEqual(t, [{ value: 1, label: 'Registered learner' }, { value: 12, label: 'Learning paths' }, { value: 8, label: 'Skill assessments' }, { value: 0, label: 'Open opportunities' }]);
});
