import test from 'node:test';
import assert from 'node:assert/strict';
import { daysLeft, deadlineText, initials, matchTone, parseTags, pay, safeHref, statusTone, toQuery } from './opportunities';

const NOW = new Date('2026-03-10T09:00:00Z');
test('days left counts to the end of the deadline day', () => {
  assert.equal(daysLeft(null, NOW), null); assert.equal(daysLeft('2026-03-10', NOW), 1); assert.equal(daysLeft('2026-03-11', NOW), 2);
  assert.equal(daysLeft('2026-03-09', NOW), -1, 'a deadline that ended earlier today or yesterday is passed'); assert.equal(daysLeft('garbage', NOW), null);
  assert.equal(deadlineText('2026-03-09', NOW), 'Deadline passed');
});
test('deadline wording', () => {
  assert.equal(deadlineText(null, NOW), 'No deadline'); assert.equal(deadlineText('2026-03-10', NOW), 'Closes today'); assert.equal(deadlineText('2026-03-08', NOW), 'Deadline passed');
  assert.equal(deadlineText('2026-03-15', NOW), '6 days left'); assert.equal(deadlineText('2026-06-30', NOW), 'Apply by 30 Jun 2026');
});
test('pay shows salary for jobs and stipend for internships', () => {
  assert.equal(pay({ type: 'JOB', salaryRange: 'A', stipend: 'B' }), 'A'); assert.equal(pay({ type: 'INTERNSHIP', salaryRange: 'A', stipend: 'B' }), 'B'); assert.equal(pay({ type: 'JOB', salaryRange: null, stipend: 'B' }), null);
});
test('query strings keep only set filters and encode values', () => {
  assert.equal(toQuery({ q: ' react ', type: undefined, page: 2, category: '' }), '?q=react&page=2'); assert.equal(toQuery({}), ''); assert.equal(toQuery({ q: 'a&b=c' }), '?q=a%26b%3Dc');
});
test('tag parsing de-duplicates ignoring case and caps the count', () => {
  assert.deepEqual(parseTags('react, node.js ,, React,\nGit  Hub'), ['react', 'node.js', 'Git Hub']); assert.equal(parseTags(Array.from({ length: 30 }, (_, i) => `t${i}`).join(',')).length, 15); assert.deepEqual(parseTags(''), []);
});
test('only http(s) links become hrefs', () => {
  assert.equal(safeHref('https://a.io/x'), 'https://a.io/x'); for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://a.io', 'nope', '', null, undefined]) assert.equal(safeHref(bad as string), undefined);
});
test('small display helpers', () => {
  assert.equal(initials('Ana Maria Student'), 'AM'); assert.equal(initials('  '), '?'); assert.equal(matchTone(80), 'green'); assert.equal(matchTone(50), 'blue'); assert.equal(matchTone(10), 'amber');
  assert.equal(statusTone('OFFERED'), 'green'); assert.equal(statusTone('REJECTED'), 'red'); assert.equal(statusTone('SUBMITTED'), 'blue');
});
