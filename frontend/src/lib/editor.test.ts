import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLines, joinLines, moveItem, removeAt, slugify, splitLines } from './editor';

test('moveItem swaps neighbours and ignores out-of-range moves', () => {
  assert.deepEqual(moveItem([1, 2, 3], 1, -1), [2, 1, 3]);
  assert.deepEqual(moveItem([1, 2, 3], 1, 1), [1, 3, 2]);
  const a = [1, 2, 3]; assert.equal(moveItem(a, 0, -1), a); assert.equal(moveItem(a, 2, 1), a); assert.equal(moveItem(a, 9, 1), a);
});
test('moveItem does not mutate its input', () => { const a = [1, 2]; moveItem(a, 0, 1); assert.deepEqual(a, [1, 2]); });
test('removeAt, line helpers and slugify', () => {
  assert.deepEqual(removeAt(['a', 'b', 'c'], 1), ['a', 'c']);
  assert.deepEqual(cleanLines(splitLines(' one \n\n two\n  ')), ['one', 'two']);
  assert.equal(joinLines(['a', 'b']), 'a\nb');
  assert.equal(slugify('  Intro to C++ & Café!  '), 'intro-to-c-cafe');
});
