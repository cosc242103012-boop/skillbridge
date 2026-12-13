import test from 'node:test';
import assert from 'node:assert/strict';
import { compareSnapshots, describeComparison, type Snapshot } from '../lib/dataSnapshot';

const snap = (counts: Record<string, number>): Snapshot => ({ takenAt: 'x', counts });

test('snapshot compare: identical or growing data passes; the new content shows up as growth', () => {
  const r = compareSnapshots(snap({ User: 10, Course: 12, Lesson: 104 }), snap({ User: 10, Course: 16, Lesson: 136 }));
  assert.equal(r.ok, true); assert.deepEqual(r.grew.map((g) => g.table), ['Course', 'Lesson']); assert.equal(r.unchanged, 1);
  assert.match(describeComparison(r), /^PASS/);
});
test('snapshot compare: ANY lost row or vanished table fails, loudly', () => {
  const lost = compareSnapshots(snap({ User: 10, Certificate: 4 }), snap({ User: 9, Certificate: 4 }));
  assert.equal(lost.ok, false); assert.deepEqual(lost.lost, [{ table: 'User', before: 10, after: 9 }]); assert.match(describeComparison(lost), /FAIL[\s\S]*LOST ROWS in User: 10 -> 9/);
  const gone = compareSnapshots(snap({ User: 10, Portfolio: 2 }), snap({ User: 10 })); assert.equal(gone.ok, false); assert.deepEqual(gone.missing, ['Portfolio']);
  assert.equal(compareSnapshots(snap({ User: 1 }), snap({ User: 0 })).ok, false, 'emptying a table is a loss');
});
test('snapshot compare: session-like tables may shrink without failing, but are still reported', () => {
  const r = compareSnapshots(snap({ Session: 8, PasswordResetToken: 3, User: 5 }), snap({ Session: 0, PasswordResetToken: 0, User: 5 }));
  assert.equal(r.ok, true); assert.deepEqual(r.ignored.sort(), ['PasswordResetToken', 'Session']);
  assert.equal(compareSnapshots(snap({ Enrollment: 8 }), snap({ Enrollment: 0 })).ok, false, 'real learner data is never exempt');
});
test('snapshot compare: new tables in the "after" snapshot are fine (additive migrations)', () => {
  assert.equal(compareSnapshots(snap({ User: 1 }), snap({ User: 1, BrandNewTable: 0 })).ok, true);
});
