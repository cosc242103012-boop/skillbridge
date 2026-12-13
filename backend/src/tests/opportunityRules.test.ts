import test from 'node:test';
import assert from 'node:assert/strict';
import { applicantQuerySchema, applicationStatusSchema, opportunityCreateSchema, opportunityPatchSchema, opportunityQuerySchema } from '../lib/opportunitySchema';
import { type AppStatus, dedupeSkills, deadlineFromDate, deadlineIsFuture, employerCanMove, employerNextStatuses, isAcceptingApplications, matchScore, studentCanWithdraw } from '../lib/opportunityRules';
import { isHttpUrl } from '../lib/urls';
import { studentProfileSchema } from '../lib/validation';

const valid = { type: 'JOB', title: 'Junior Developer', category: 'Development', location: 'Lahore', description: 'x'.repeat(60) };

test('only http(s) links are accepted, so javascript: and data: links cannot reach a public page', () => {
  for (const ok of ['https://github.com/me', 'http://example.org/a?b=1', 'http://localhost:3000']) assert.equal(isHttpUrl(ok), true, ok);
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<script>1</script>', 'ftp://example.com', 'file:///etc/passwd', 'https://nodot', 'not a url', '//evil.com', '']) assert.equal(isHttpUrl(bad), false, bad);
});
test('regression: the existing student profile schema now rejects javascript: links', () => {
  assert.equal(studentProfileSchema.safeParse({ githubUrl: 'javascript:alert(1)' }).success, false);
  assert.equal(studentProfileSchema.safeParse({ linkedinUrl: 'data:text/html,hi' }).success, false);
  const ok = studentProfileSchema.parse({ githubUrl: 'https://github.com/me', linkedinUrl: '' });
  assert.equal(ok.githubUrl, 'https://github.com/me'); assert.equal(ok.linkedinUrl, null); // empty still clears the field
});

test('skills are de-duplicated ignoring case and spacing, keeping the first spelling', () => {
  assert.deepEqual(dedupeSkills(['React', ' react ', 'Node.js', 'node.JS', 'HTML  &  CSS', 'html & css', '']), ['React', 'Node.js', 'HTML & CSS']);
});

test('a deadline covers the whole of its last day (UTC)', () => {
  const d = deadlineFromDate('2026-06-30')!;
  assert.equal(d.toISOString(), '2026-06-30T23:59:59.999Z');
  assert.equal(isAcceptingApplications({ status: 'OPEN', deadline: d }, new Date('2026-06-30T20:00:00Z')), true);
  assert.equal(isAcceptingApplications({ status: 'OPEN', deadline: d }, new Date('2026-07-01T00:00:00Z')), false);
  assert.equal(isAcceptingApplications({ status: 'OPEN', deadline: null }, new Date()), true);
  for (const status of ['DRAFT', 'CLOSED']) assert.equal(isAcceptingApplications({ status, deadline: null }, new Date()), false);
  assert.equal(deadlineIsFuture('2026-01-01', new Date('2026-01-01T12:00:00Z')), true); assert.equal(deadlineIsFuture('2025-12-31', new Date('2026-01-01T12:00:00Z')), false); assert.equal(deadlineIsFuture(null, new Date()), true);
});

test('skill match is the share of required skills the student lists, ignoring case', () => {
  assert.deepEqual(matchScore(['react', 'CSS'], ['React', 'CSS', 'TypeScript', 'Git']), { percent: 50, matched: ['React', 'CSS'], missing: ['TypeScript', 'Git'] });
  assert.equal(matchScore([], ['A', 'B', 'C'])!.percent, 0);
  assert.equal(matchScore(['a'], ['A'])!.percent, 100);
  assert.equal(matchScore(['a'], []), null); // nothing to compare against
  assert.equal(matchScore(['x'], ['a', 'b', 'c'])!.percent, 0); assert.equal(matchScore(['a'], ['a', 'b', 'c'])!.percent, 33);
});

const ALL: AppStatus[] = ['SUBMITTED', 'REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED', 'WITHDRAWN'];
test('employer status flow: forward moves allowed, finals are final, a rejection can be reopened, nothing moves back to SUBMITTED', () => {
  assert.equal(employerCanMove('SUBMITTED', 'SHORTLISTED'), true); assert.equal(employerCanMove('INTERVIEW', 'OFFERED'), true);
  assert.equal(employerCanMove('SUBMITTED', 'OFFERED'), false); // cannot skip straight to an offer
  assert.equal(employerCanMove('REJECTED', 'REVIEWING'), true);
  for (const to of ALL) { assert.equal(employerCanMove('OFFERED', to), false); assert.equal(employerCanMove('WITHDRAWN', to), false); assert.equal(employerCanMove(to, 'SUBMITTED'), false); assert.equal(employerCanMove(to, 'WITHDRAWN'), false); assert.equal(employerCanMove(to, to), false); }
  assert.deepEqual(employerNextStatuses('OFFERED'), []);
});
test('students can withdraw until the employer rejects or they already withdrew', () => {
  assert.deepEqual(ALL.filter(studentCanWithdraw), ['SUBMITTED', 'REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED']);
});

test('listing validation: required fields, internship needs a duration, limits', () => {
  assert.equal(opportunityCreateSchema.safeParse(valid).success, true);
  const d = opportunityCreateSchema.parse(valid); assert.equal(d.status, 'OPEN'); assert.equal(d.workMode, 'ONSITE'); assert.deepEqual(d.skills, []);
  const intern = opportunityCreateSchema.safeParse({ ...valid, type: 'INTERNSHIP' });
  assert.equal(intern.success, false); if (!intern.success) assert.deepEqual(intern.error.flatten().fieldErrors.durationWeeks, ['Internships need a duration in weeks.']);
  assert.equal(opportunityCreateSchema.safeParse({ ...valid, type: 'INTERNSHIP', durationWeeks: 8 }).success, true);
  assert.equal(opportunityCreateSchema.safeParse({ ...valid, description: 'too short' }).success, false);
  assert.equal(opportunityCreateSchema.safeParse({ ...valid, title: 'abc' }).success, false);
  assert.equal(opportunityCreateSchema.safeParse({ ...valid, skills: Array(16).fill('x') }).success, false);
  assert.equal(opportunityCreateSchema.safeParse({ ...valid, deadline: '31/12/2026' }).success, false);
  assert.equal(opportunityCreateSchema.safeParse({ ...valid, deadline: '2026-02-30x' }).success, false);
  assert.equal(opportunityCreateSchema.safeParse({ ...valid, status: 'CLOSED' }).success, false); // closing goes through the status endpoint
  assert.equal(opportunityCreateSchema.safeParse({ ...valid, durationWeeks: 99, type: 'INTERNSHIP' }).success, false);
  assert.equal(opportunityCreateSchema.parse({ ...valid, salaryRange: '' }).salaryRange, null);
});
test('patching a listing cannot change its status and does not inject defaults', () => {
  const p = opportunityPatchSchema.parse({ title: 'A new title', status: 'CLOSED' } as never);
  assert.deepEqual(p, { title: 'A new title' });
});

test('query parsing: case-insensitive filters, safe defaults and page-size cap', () => {
  const q = opportunityQuerySchema.parse({ type: 'job', workMode: 'remote' });
  assert.equal(q.type, 'JOB'); assert.equal(q.workMode, 'REMOTE'); assert.equal(q.page, 1); assert.equal(q.pageSize, 10); assert.equal(q.sort, 'newest');
  assert.equal(opportunityQuerySchema.parse({ type: '' }).type, undefined);
  assert.equal(opportunityQuerySchema.safeParse({ type: 'volunteer' }).success, false);
  assert.equal(opportunityQuerySchema.safeParse({ pageSize: '500' }).success, false);
  assert.equal(opportunityQuerySchema.safeParse({ page: '0' }).success, false);
  assert.equal(opportunityQuerySchema.safeParse({ sort: 'salary' }).success, false);
  assert.equal(applicantQuerySchema.parse({ status: 'shortlisted' }).status, 'SHORTLISTED');
});
test('employers cannot set WITHDRAWN through the status schema, and notes are trimmed', () => {
  assert.equal(applicationStatusSchema.safeParse({ status: 'WITHDRAWN' }).success, false); assert.equal(applicationStatusSchema.safeParse({ status: 'bogus' }).success, false);
  assert.equal(applicationStatusSchema.parse({ status: 'REVIEWING', employerNote: '  ' }).employerNote, null);
});
