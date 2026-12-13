import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from './phase6Memory';
import { opportunityCreateSchema, opportunityQuerySchema } from '../lib/opportunitySchema';
import * as svc from '../services/opportunityService';
import { AppError } from '../lib/errors';

const NOW = new Date('2026-03-10T09:00:00Z');
const input = (over: Record<string, unknown> = {}) => opportunityCreateSchema.parse({ type: 'JOB', title: 'Junior Developer', category: 'Development', location: 'Lahore', description: 'Build and maintain web interfaces with a friendly team.'.padEnd(60, '.'), skills: ['React', 'TypeScript'], deadline: '2026-04-30', ...over });
const q = (over: Record<string, unknown> = {}) => opportunityQuerySchema.parse(over);
const rejects = (p: Promise<unknown>, status: number, re?: RegExp) => assert.rejects(p, (e: unknown) => e instanceof AppError && e.status === status && (!re || re.test(e.message)));

function setup() {
  const w = new World(); const repo = w.opportunityRepo();
  const e1 = w.addEmployer('Acme Labs'); const e2 = w.addEmployer('Other Co');
  const ana = w.addUser('s', 'Ana Student'); const bo = w.addUser('s', 'Bo Student');
  return { w, repo, e1, e2, ana, bo, st: (id: string) => ({ id, role: 'STUDENT' as const }) };
}
const publish = (s: ReturnType<typeof setup>, over: Record<string, unknown> = {}, as = s.e1.userId) => svc.createListing(s.repo, as, input(over), { now: NOW }).then((r) => r.listing);

test('employer creates a listing; it appears publicly, drafts and other filters behave', async () => {
  const s = setup();
  const job = await publish(s); const intern = await publish(s, { type: 'INTERNSHIP', title: 'Design Intern', category: 'Design', durationWeeks: 8, workMode: 'REMOTE', skills: ['Figma'] });
  const draft = await publish(s, { title: 'Hidden draft role', status: 'DRAFT' });
  const all = await svc.searchOpportunities(s.repo, q(), null, { now: NOW });
  assert.deepEqual(all.items.map((i) => i.id).sort(), [job.id, intern.id].sort()); assert.equal(all.total, 2);
  assert.ok(!all.items.some((i) => i.id === draft.id), 'draft is not listed');
  assert.deepEqual(all.categories, ['Design', 'Development']);
  assert.deepEqual((await svc.searchOpportunities(s.repo, q({ type: 'internship' }), null, { now: NOW })).items.map((i) => i.id), [intern.id]);
  assert.deepEqual((await svc.searchOpportunities(s.repo, q({ workMode: 'remote' }), null, { now: NOW })).items.map((i) => i.id), [intern.id]);
  assert.deepEqual((await svc.searchOpportunities(s.repo, q({ skill: 'figma' }), null, { now: NOW })).items.map((i) => i.id), [intern.id]);
  assert.equal((await svc.searchOpportunities(s.repo, q({ q: 'acme' }), null, { now: NOW })).total, 2); // company name is searchable
  assert.equal((await svc.searchOpportunities(s.repo, q({ q: 'nothing-matches' }), null, { now: NOW })).total, 0);
  await rejects(svc.getOpportunity(s.repo, draft.id, null, { now: NOW }), 404); // a draft is not reachable by id either
  const detail = await svc.getOpportunity(s.repo, job.id, null, { now: NOW });
  assert.equal(detail.viewer, null); assert.equal(detail.company.name, 'Acme Labs');
  assert.ok(!JSON.stringify(all).includes(s.e1.userId), "employer's user id never leaks into public listings");
});

test('listings past their deadline disappear from search and refuse applications; the last day still counts', async () => {
  const s = setup(); const job = await publish(s, { deadline: '2026-03-10' });
  assert.equal((await svc.searchOpportunities(s.repo, q(), null, { now: NOW })).total, 1); // 9am on the deadline day: still open
  const later = new Date('2026-03-11T00:00:01Z');
  assert.equal((await svc.searchOpportunities(s.repo, q(), null, { now: later })).total, 0);
  await rejects(svc.applyTo(s.repo, s.ana, job.id, { coverLetter: null, sharePortfolio: false }, { now: later }), 409, /deadline/);
  assert.equal((await svc.employerListings(s.repo, s.e1.userId, { now: later })).listings[0].expired, true);
});

test('creating a listing: deadline in the past, internship without duration, open-listing cap and unknown employer', async () => {
  const s = setup();
  await rejects(svc.createListing(s.repo, s.e1.userId, input({ deadline: '2026-03-01' }), { now: NOW }), 422, /deadline/);
  assert.ok((await svc.createListing(s.repo, s.e1.userId, input({ deadline: '2026-03-01', status: 'DRAFT' }), { now: NOW })).listing, 'a draft may keep an old date until it is published');
  await rejects(svc.createListing(s.repo, s.ana, input(), { now: NOW }), 404); // a student account has no employer profile
  for (let i = 0; i < svc.MAX_OPEN_LISTINGS; i++) await publish(s, { title: `Role number ${i}` });
  await rejects(svc.createListing(s.repo, s.e1.userId, input(), { now: NOW }), 409, /at most/);
  assert.ok(await publish(s, {}, s.e2.userId), 'the cap is per employer');
  const j = await publish(s, { title: 'Job with stray duration', durationWeeks: 12 }, s.e2.userId); assert.equal(j.durationWeeks, null); // jobs never carry a duration
});

test('skills on a listing are saved without case duplicates', async () => {
  const s = setup(); const l = await publish(s, { skills: ['React', 'react', ' TypeScript '] });
  assert.deepEqual(l.skills, ['React', 'TypeScript']);
});

test('a student applies once; the employer is notified; duplicates, closed and draft listings are refused', async () => {
  const s = setup(); const job = await publish(s);
  const r = await svc.applyTo(s.repo, s.ana, job.id, { coverLetter: 'I would love this role.', sharePortfolio: false }, { now: NOW });
  assert.equal(r.application.status, 'SUBMITTED');
  assert.equal(s.w.notes.length, 1); assert.equal(s.w.notes[0].userId, s.e1.userId); assert.match(s.w.notes[0].body, /Ana Student/); assert.match(s.w.notes[0].link, new RegExp(`/employer/listings/${job.id}/applicants`));
  await rejects(svc.applyTo(s.repo, s.ana, job.id, { coverLetter: null, sharePortfolio: false }, { now: NOW }), 409, /already applied/);
  assert.equal(s.w.apps.length, 1, 'no second row');
  const draft = await publish(s, { status: 'DRAFT' }); await rejects(svc.applyTo(s.repo, s.bo, draft.id, { coverLetter: null, sharePortfolio: false }, { now: NOW }), 404);
  await svc.setListingStatus(s.repo, s.e1.userId, job.id, 'CLOSED', { now: NOW });
  await rejects(svc.applyTo(s.repo, s.bo, job.id, { coverLetter: null, sharePortfolio: false }, { now: NOW }), 409, /closed/);
  await rejects(svc.applyTo(s.repo, s.bo, 'missing', { coverLetter: null, sharePortfolio: false }, { now: NOW }), 404);
});

test('withdrawing: allowed while active, notifies the employer, re-applying starts fresh, rejected applications stay closed', async () => {
  const s = setup(); const job = await publish(s);
  const { application } = await svc.applyTo(s.repo, s.ana, job.id, { coverLetter: 'first', sharePortfolio: false }, { now: NOW });
  await rejects(svc.withdrawApplication(s.repo, s.bo, application.id), 404); // someone else's application
  await svc.withdrawApplication(s.repo, s.ana, application.id, { now: NOW });
  assert.equal(s.w.apps[0].status, 'WITHDRAWN'); assert.ok(s.w.notes.some((n) => /withdrawn/i.test(n.title) && n.userId === s.e1.userId));
  await rejects(svc.withdrawApplication(s.repo, s.ana, application.id), 409, /already withdrawn/);
  await svc.applyTo(s.repo, s.ana, job.id, { coverLetter: 'second', sharePortfolio: false }, { now: NOW });
  assert.equal(s.w.apps.length, 1, 're-apply reuses the row'); assert.equal(s.w.apps[0].status, 'SUBMITTED'); assert.equal(s.w.apps[0].coverLetter, 'second');
  await svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'REJECTED', employerNote: null }, { now: NOW });
  await rejects(svc.withdrawApplication(s.repo, s.ana, application.id), 409, /closed by the employer/);
});

test('employer moves an application through the flow; the student is told; invalid moves and other employers are refused', async () => {
  const s = setup(); const job = await publish(s);
  const { application } = await svc.applyTo(s.repo, s.ana, job.id, { coverLetter: null, sharePortfolio: false }, { now: NOW });
  s.w.notes.length = 0;
  await rejects(svc.updateApplicationStatus(s.repo, s.e2.userId, application.id, { status: 'SHORTLISTED', employerNote: null }), 404); // another employer cannot see it
  await rejects(svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'OFFERED', employerNote: null }), 409, /cannot be moved/);
  await svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'SHORTLISTED', employerNote: 'Strong portfolio' }, { now: NOW });
  assert.equal(s.w.apps[0].status, 'SHORTLISTED'); assert.equal(s.w.notes.length, 1); assert.equal(s.w.notes[0].userId, s.ana); assert.match(s.w.notes[0].title, /shortlisted/); assert.equal(s.w.notes[0].link, '/student/applications');
  await svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'SHORTLISTED', employerNote: 'Call on Monday' });
  assert.equal(s.w.notes.length, 1, 'editing only the note does not notify again'); assert.equal(s.w.apps[0].employerNote, 'Call on Monday');
  await svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'INTERVIEW', employerNote: null }); await svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'OFFERED', employerNote: null });
  assert.equal(s.w.apps[0].status, 'OFFERED'); await rejects(svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'REJECTED', employerNote: null }), 409);
  // The internal note is never visible to the student.
  const mine = await svc.myApplications(s.repo, s.ana, { now: NOW });
  assert.ok(!JSON.stringify(mine).includes('Call on Monday')); assert.ok(!JSON.stringify(mine).toLowerCase().includes('employernote'));
  assert.equal(mine[0].statusLabel, 'Offer made'); assert.equal(mine[0].canWithdraw, true);
});

test("employer applicant list: scoped to the employer's own listing, filters, counts, match score, contact details", async () => {
  const s = setup(); const job = await publish(s, { skills: ['React', 'TypeScript', 'Git', 'CSS'] }); const other = await publish(s, { title: 'Other employer role' }, s.e2.userId);
  s.w.setSkills(s.ana, [{ name: 'React' }, { name: 'CSS' }]); s.w.setSkills(s.bo, [{ name: 'Python' }]); s.w.profiles.set(s.ana, { headline: 'Frontend learner', bio: null, location: 'Lahore', education: null, githubUrl: null, linkedinUrl: null, openToWork: true });
  const a1 = await svc.applyTo(s.repo, s.ana, job.id, { coverLetter: 'Hello', sharePortfolio: false }, { now: NOW }); await svc.applyTo(s.repo, s.bo, job.id, { coverLetter: null, sharePortfolio: false }, { now: NOW });
  await rejects(svc.listApplicants(s.repo, s.e2.userId, job.id), 404); await rejects(svc.listApplicants(s.repo, s.e1.userId, other.id), 404);
  const all = await svc.listApplicants(s.repo, s.e1.userId, job.id);
  assert.equal(all.applicants.length, 2); assert.deepEqual(all.counts, { SUBMITTED: 2 });
  const ana = all.applicants.find((a) => a.id === a1.application.id)!;
  assert.equal(ana.match!.percent, 50); assert.deepEqual(ana.match!.missing, ['TypeScript', 'Git']); assert.equal(ana.candidate.email, `${s.ana}@example.test`); assert.equal(ana.candidate.headline, 'Frontend learner');
  assert.deepEqual(ana.nextStatuses, ['REVIEWING', 'SHORTLISTED', 'REJECTED']);
  await svc.updateApplicationStatus(s.repo, s.e1.userId, a1.application.id, { status: 'SHORTLISTED', employerNote: null });
  assert.deepEqual((await svc.listApplicants(s.repo, s.e1.userId, job.id, { status: 'SHORTLISTED' })).applicants.map((a) => a.id), [a1.application.id]);
  assert.deepEqual((await svc.listApplicants(s.repo, s.e1.userId, job.id, { q: 'python' })).applicants.map((a) => a.candidate.fullName), ['Bo Student']);
});

test('portfolio access for an employer: private portfolios are reachable only when the student shared them with that application', async () => {
  const s = setup(); const job = await publish(s);
  const pf = s.w.portfolioRepo(); await pf.create(s.ana, { slug: 'ana', title: 'Ana', about: null }); await pf.create(s.bo, { slug: 'bo', title: 'Bo', about: null });
  await svc.applyTo(s.repo, s.ana, job.id, { coverLetter: null, sharePortfolio: true }, { now: NOW });
  await svc.applyTo(s.repo, s.bo, job.id, { coverLetter: null, sharePortfolio: false }, { now: NOW });
  const r = await svc.listApplicants(s.repo, s.e1.userId, job.id);
  assert.equal(r.applicants.find((a) => a.candidate.fullName === 'Ana Student')!.portfolioSlug, 'ana');
  assert.equal(r.applicants.find((a) => a.candidate.fullName === 'Bo Student')!.portfolioSlug, null, 'private and not shared');
  s.w.portfolios.find((p) => p.userId === s.bo)!.isPublic = true;
  assert.equal((await svc.listApplicants(s.repo, s.e1.userId, job.id)).applicants.find((a) => a.candidate.fullName === 'Bo Student')!.portfolioSlug, 'bo', 'public portfolios are visible regardless');
  // Sharing is ignored when there is no portfolio to share.
  const cy = s.w.addUser('s', 'Cy'); await svc.applyTo(s.repo, cy, job.id, { coverLetter: null, sharePortfolio: true }, { now: NOW });
  assert.equal(s.w.apps.find((a) => a.userId === cy)!.sharePortfolio, false);
});

test('editing a listing: ownership, internship duration, type change rules, status handled separately, reopen rules', async () => {
  const s = setup(); const job = await publish(s);
  await rejects(svc.updateListing(s.repo, s.e2.userId, job.id, { title: 'Hijacked title' }), 404);
  const r = await svc.updateListing(s.repo, s.e1.userId, job.id, { title: 'Senior Developer', skills: ['Go'], status: 'CLOSED' } as never, { now: NOW });
  assert.equal(r.listing.title, 'Senior Developer'); assert.deepEqual(r.listing.skills, ['Go']); assert.equal(r.listing.status, 'OPEN', 'status is ignored here');
  await rejects(svc.updateListing(s.repo, s.e1.userId, job.id, { type: 'INTERNSHIP' }, { now: NOW }), 422, /duration/);
  const ok = await svc.updateListing(s.repo, s.e1.userId, job.id, { type: 'INTERNSHIP', durationWeeks: 10 }, { now: NOW }); assert.equal(ok.listing.type, 'INTERNSHIP'); assert.equal(ok.listing.durationWeeks, 10);
  await svc.applyTo(s.repo, s.ana, job.id, { coverLetter: null, sharePortfolio: false }, { now: NOW });
  await rejects(svc.updateListing(s.repo, s.e1.userId, job.id, { type: 'JOB' }, { now: NOW }), 409, /cannot change/);
  await rejects(svc.updateListing(s.repo, s.e1.userId, job.id, { deadline: '2026-01-01' }, { now: NOW }), 422, /deadline/);
  await svc.setListingStatus(s.repo, s.e1.userId, job.id, 'CLOSED', { now: NOW });
  await svc.updateListing(s.repo, s.e1.userId, job.id, { deadline: '2026-01-01' }, { now: NOW }); // closed listing: allowed, but then...
  await rejects(svc.setListingStatus(s.repo, s.e1.userId, job.id, 'OPEN', { now: NOW }), 422, /Move the deadline/);
  await svc.updateListing(s.repo, s.e1.userId, job.id, { deadline: '2026-05-01' }, { now: NOW });
  assert.equal((await svc.setListingStatus(s.repo, s.e1.userId, job.id, 'OPEN', { now: NOW })).listing.status, 'OPEN');
});

test('deleting: only without applications; closing keeps them; other employers cannot delete', async () => {
  const s = setup(); const a = await publish(s); const b = await publish(s, { title: 'Role with applicants' });
  await rejects(svc.deleteListing(s.repo, s.e2.userId, a.id), 404);
  await svc.deleteListing(s.repo, s.e1.userId, a.id); assert.equal(s.w.opps.length, 1);
  await svc.applyTo(s.repo, s.ana, b.id, { coverLetter: null, sharePortfolio: false }, { now: NOW });
  await rejects(svc.deleteListing(s.repo, s.e1.userId, b.id), 409, /Close it instead/); assert.equal(s.w.apps.length, 1);
});

test('saving: toggles, idempotent, drafts and closed listings refused, flags appear in search, saved list works', async () => {
  const s = setup(); const job = await publish(s); const other = await publish(s, { title: 'Another open role' });
  await svc.setSaved(s.repo, s.ana, job.id, true); await svc.setSaved(s.repo, s.ana, job.id, true);
  assert.equal(s.w.saved.size, 1);
  const list = await svc.searchOpportunities(s.repo, q(), s.st(s.ana), { now: NOW });
  assert.equal(list.items.find((i) => i.id === job.id)!.saved, true); assert.equal(list.items.find((i) => i.id === other.id)!.saved, false);
  assert.equal((await svc.searchOpportunities(s.repo, q(), s.st(s.bo), { now: NOW })).items.every((i) => !i.saved), true, 'saves are per student');
  assert.deepEqual((await svc.mySaved(s.repo, s.ana, { now: NOW })).map((x) => x.id), [job.id]);
  await svc.setSaved(s.repo, s.ana, job.id, false); assert.equal(s.w.saved.size, 0);
  await svc.setListingStatus(s.repo, s.e1.userId, other.id, 'CLOSED', { now: NOW }); await rejects(svc.setSaved(s.repo, s.ana, other.id, true), 409);
  const draft = await publish(s, { status: 'DRAFT' }); await rejects(svc.setSaved(s.repo, s.ana, draft.id, true), 404);
});

test("detail for a student shows saved/applied state and skill match; other roles get no personal data", async () => {
  const s = setup(); const job = await publish(s, { skills: ['React', 'Git'] }); s.w.setSkills(s.ana, [{ name: 'git' }]);
  await svc.applyTo(s.repo, s.ana, job.id, { coverLetter: null, sharePortfolio: false }, { now: NOW }); await svc.setSaved(s.repo, s.ana, job.id, true);
  const d = await svc.getOpportunity(s.repo, job.id, s.st(s.ana), { now: NOW });
  assert.equal(d.viewer!.saved, true); assert.equal(d.viewer!.application!.status, 'SUBMITTED'); assert.equal(d.viewer!.match!.percent, 50); assert.equal(d.viewer!.hasPortfolio, false);
  assert.equal((await svc.getOpportunity(s.repo, job.id, { id: s.e1.userId, role: 'EMPLOYER' }, { now: NOW })).viewer, null);
});

test('sort by match: best match first, pagination applies after sorting, anonymous viewers fall back to newest', async () => {
  const s = setup();
  const a = await publish(s, { title: 'Low match role', skills: ['Rust', 'Go', 'C++'] }); const b = await publish(s, { title: 'High match role', skills: ['React', 'CSS'] }); const c = await publish(s, { title: 'No skills listed role', skills: [] });
  s.w.setSkills(s.ana, [{ name: 'React' }, { name: 'CSS' }, { name: 'Go' }]);
  const r = await svc.searchOpportunities(s.repo, q({ sort: 'match' }), s.st(s.ana), { now: NOW });
  assert.deepEqual(r.items.map((i) => i.id), [b.id, a.id, c.id]); assert.deepEqual(r.items.map((i) => i.match?.percent ?? null), [100, 33, null]);
  const p2 = await svc.searchOpportunities(s.repo, q({ sort: 'match', pageSize: 1, page: 2 }), s.st(s.ana), { now: NOW }); assert.deepEqual(p2.items.map((i) => i.id), [a.id]); assert.equal(p2.totalPages, 3);
  const anon = await svc.searchOpportunities(s.repo, q({ sort: 'match' }), null, { now: NOW }); assert.deepEqual(anon.items.map((i) => i.id), [c.id, b.id, a.id]); assert.ok(anon.items.every((i) => i.match === null));
});

test('pagination reports totals and pages', async () => {
  const s = setup(); for (let i = 0; i < 7; i++) await publish(s, { title: `Open role ${i}` });
  const p = await svc.searchOpportunities(s.repo, q({ pageSize: 3, page: 3 }), null, { now: NOW });
  assert.equal(p.total, 7); assert.equal(p.totalPages, 3); assert.equal(p.items.length, 1);
});

test('employer listing overview includes application counts and the verified flag', async () => {
  const s = setup(); const unverified = s.w.addEmployer('New Startup', false); const j = await publish(s);
  await svc.applyTo(s.repo, s.ana, j.id, { coverLetter: null, sharePortfolio: false }, { now: NOW });
  const o = await svc.employerListings(s.repo, s.e1.userId, { now: NOW }); assert.equal(o.listings[0].applicationCount, 1); assert.equal(o.verified, true);
  assert.equal((await svc.employerListings(s.repo, unverified.userId)).verified, false);
  const l = await svc.createListing(s.repo, unverified.userId, input(), { now: NOW }); assert.equal(l.listing.company.verified, false, 'public listings carry the unverified flag so students can see it');
});

test('a private note can be saved on a brand-new application without notifying; nothing can move back to Submitted', async () => {
  const s = setup(); const job = await publish(s); const { application } = await svc.applyTo(s.repo, s.ana, job.id, { coverLetter: null, sharePortfolio: false }, { now: NOW }); s.w.notes.length = 0;
  await svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'SUBMITTED', employerNote: 'Looks promising' });
  assert.equal(s.w.apps[0].status, 'SUBMITTED'); assert.equal(s.w.apps[0].employerNote, 'Looks promising'); assert.equal(s.w.notes.length, 0);
  await svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'REVIEWING', employerNote: null }, { now: NOW });
  await rejects(svc.updateApplicationStatus(s.repo, s.e1.userId, application.id, { status: 'SUBMITTED', employerNote: null }), 409, /cannot be moved/);
});
