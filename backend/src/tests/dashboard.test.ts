import test from 'node:test';
import assert from 'node:assert/strict';
import { profileCompleteness, progressPercent } from '../lib/dashboard';

test('profile completeness counts filled fields and lists what is missing', () => {
  assert.deepEqual(profileCompleteness(null, 0), { percent: 0, missing: ['headline', 'bio', 'location', 'education', 'GitHub or LinkedIn link', 'at least 3 skills'] });
  const full = profileCompleteness({ headline: 'h', bio: 'b', location: 'l', education: 'e', githubUrl: 'https://x.co' }, 3);
  assert.equal(full.percent, 100); assert.deepEqual(full.missing, []);
  assert.equal(profileCompleteness({ headline: 'h', bio: 'b', location: 'l' }, 1).percent, 50);
});
test('progress percent handles zero totals and caps at 100', () => {
  assert.equal(progressPercent(0, 0), 0); assert.equal(progressPercent(3, 12), 25); assert.equal(progressPercent(15, 12), 100);
});
