import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from './phase6Memory';
import { MemVerificationRepo } from './phase7Memory';
import * as v from '../services/employerVerificationService';
import { domainSignals, emailDomain, profileChangeResetsVerification, verificationReadiness, websiteHost, MAX_SUBMISSIONS_PER_30_DAYS } from '../lib/verificationRules';
import { employerListQuerySchema, verificationDecisionSchema, verificationNoteSchema, verificationSubmitSchema } from '../lib/verificationSchema';
import { employerProfileSchema } from '../lib/validation';
import { AppError } from '../lib/errors';

const rejects = (p: Promise<unknown>, status: number, re?: RegExp) => assert.rejects(p, (e: unknown) => e instanceof AppError && e.status === status && (!re || re.test(e.message)));
const MSG = 'Our registration number is on the website footer; contact hr@acme.example to confirm.';
const NOW = new Date('2026-03-10T09:00:00Z');

function setup(opts: { ready?: boolean; verified?: boolean } = {}) {
  const w = new World(); w.clock = NOW; const repo = new MemVerificationRepo(w); const admin = w.addAdmin('Root Admin');
  const emp = w.addEmployer('Acme Labs', opts.verified ?? false);
  if (opts.ready !== false) w.profileExtra.set(emp.employerId, { website: 'https://www.acme.example/about', description: 'We build learning tools for schools across the region.' });
  w.users.get(emp.userId)!.email = 'hr@acme.example';
  return { w, repo, admin, emp };
}

test('domain helpers: host extraction, free-mail detection, matching email domain', () => {
  assert.equal(websiteHost('https://www.Acme.com/about?x=1'), 'acme.com'); assert.equal(websiteHost('javascript:alert(1)'), null); assert.equal(websiteHost(null), null); assert.equal(emailDomain('A@B.Co'), 'b.co');
  assert.deepEqual(domainSignals('hr@acme.com', 'https://acme.com'), { emailDomain: 'acme.com', websiteHost: 'acme.com', freeEmail: false, domainMatches: true });
  assert.equal(domainSignals('hr@mail.acme.com', 'https://www.acme.com').domainMatches, true, 'sub-domain of the company site');
  assert.equal(domainSignals('boss@gmail.com', 'https://gmail.com').domainMatches, false, 'a free mailbox never counts as company proof');
  assert.equal(domainSignals('boss@gmail.com', 'https://acme.com').freeEmail, true); assert.equal(domainSignals('x@evilacme.com', 'https://acme.com').domainMatches, false, 'look-alike domain');
  assert.equal(domainSignals('x@acme.com', null).domainMatches, false);
});
test('profile readiness and when changes remove the badge', () => {
  assert.deepEqual(verificationReadiness({ companyName: 'A', website: null, description: 'short' }).missing.length, 3);
  assert.equal(verificationReadiness({ companyName: 'Acme', website: 'https://acme.com', description: 'd'.repeat(40) }).ready, true);
  const before = { companyName: 'Acme Labs', website: 'https://www.acme.com/a' };
  assert.equal(profileChangeResetsVerification(before, { companyName: '  acme   LABS ' }), false, 'case and spacing are not a change');
  assert.equal(profileChangeResetsVerification(before, { website: 'https://acme.com/other' }), false, 'same host');
  assert.equal(profileChangeResetsVerification(before, { companyName: 'Acme Holdings' }), true); assert.equal(profileChangeResetsVerification(before, { website: 'https://acme-labs.com' }), true);
  assert.equal(profileChangeResetsVerification(before, { website: null }), true); assert.equal(profileChangeResetsVerification(before, {}), false);
});
test('validation: reasons are required for refusals; employers cannot set the badge through their profile', () => {
  assert.equal(verificationSubmitSchema.safeParse({ message: 'too short' }).success, false);
  assert.equal(verificationDecisionSchema.safeParse({ decision: 'APPROVE' }).success, true); assert.equal(verificationDecisionSchema.safeParse({ decision: 'REJECT' }).success, false); assert.equal(verificationDecisionSchema.safeParse({ decision: 'REJECT', note: 'short' }).success, false);
  assert.equal(verificationDecisionSchema.safeParse({ decision: 'REJECT', note: 'Website does not mention the company.' }).success, true); assert.equal(verificationDecisionSchema.safeParse({ decision: 'REVOKE', note: 'x'.repeat(20) }).success, false);
  assert.equal(verificationNoteSchema.safeParse({ note: '' }).success, false); assert.equal(employerListQuerySchema.parse({ verified: 'false' }).verified, false);
  assert.ok(!('verified' in employerProfileSchema.parse({ companyName: 'Acme', verified: true })), 'an employer cannot verify themselves');
});

test('submitting: needs a complete profile, one open request, and respects the 30-day limit', async () => {
  const s = setup({ ready: false });
  await rejects(v.submitVerification(s.repo, s.emp.userId, { message: MSG }, { now: NOW }), 422, /website/);
  const me = await v.getMyVerification(s.repo, s.emp.userId, { now: NOW }); assert.equal(me.canSubmit, false); assert.match(me.reason!, /Complete your company profile/);
  const s2 = setup(); assert.equal((await v.getMyVerification(s2.repo, s2.emp.userId, { now: NOW })).canSubmit, true);
  const r = await v.submitVerification(s2.repo, s2.emp.userId, { message: MSG }, { now: NOW }); assert.equal(r.request.status, 'PENDING');
  assert.deepEqual(s2.w.notes.filter((n) => n.userId === s2.admin).map((n) => n.title), ['New employer verification request']);
  await rejects(v.submitVerification(s2.repo, s2.emp.userId, { message: MSG }, { now: NOW }), 409, /waiting for review/);
  assert.equal((await v.getMyVerification(s2.repo, s2.emp.userId, { now: NOW })).reason, 'Your request is waiting for review.');
  await rejects(v.submitVerification(setup({ verified: true }).repo, 'nobody', { message: MSG }), 404);
  const s3 = setup({ verified: true }); await rejects(v.submitVerification(s3.repo, s3.emp.userId, { message: MSG }), 409, /already verified/);
});

test('admin approves: badge set, employer told, cannot be decided twice, signals shown', async () => {
  const s = setup(); const { request } = await v.submitVerification(s.repo, s.emp.userId, { message: MSG }, { now: NOW });
  const q = await v.adminListVerifications(s.repo, { status: 'PENDING', page: 1, pageSize: 10 });
  assert.equal(q.total, 1); assert.equal(q.items[0].signals.domainMatches, true); assert.equal(q.items[0].employer.contactEmail, 'hr@acme.example'); assert.equal(q.items[0].profileChangedSinceSubmission, false);
  await v.decideVerification(s.repo, s.admin, request.id, { decision: 'APPROVE', note: null }, { now: NOW });
  assert.equal(s.w.employers.get(s.emp.userId)!.verified, true); assert.ok(s.w.notes.some((n) => n.userId === s.emp.userId && /is verified/.test(n.title)));
  await rejects(v.decideVerification(s.repo, s.admin, request.id, { decision: 'REJECT', note: 'Changed my mind later.' }), 409, /already decided/); assert.equal(s.w.employers.get(s.emp.userId)!.verified, true);
  await rejects(v.decideVerification(s.repo, s.admin, 'missing', { decision: 'APPROVE', note: null }), 404);
  assert.equal((await v.getMyVerification(s.repo, s.emp.userId)).verified, true);
});
test('a refusal gives the employer the reason and lets them try again; the 30-day cap then applies', async () => {
  const s = setup(); let last = '';
  for (let i = 0; i < MAX_SUBMISSIONS_PER_30_DAYS; i++) {
    const r = await v.submitVerification(s.repo, s.emp.userId, { message: MSG }, { now: NOW }); last = r.request.id;
    await v.decideVerification(s.repo, s.admin, last, { decision: 'REJECT', note: `Reason number ${i + 1}: website does not match.` }, { now: NOW });
  }
  assert.equal(s.w.employers.get(s.emp.userId)!.verified, false);
  const me = await v.getMyVerification(s.repo, s.emp.userId, { now: NOW }); assert.equal(me.request!.status, 'REJECTED'); assert.match(me.request!.reviewNote!, /Reason number 3/); assert.equal(me.canSubmit, false);
  await rejects(v.submitVerification(s.repo, s.emp.userId, { message: MSG }, { now: NOW }), 429);
  const later = new Date(NOW.getTime() + 31 * 86_400_000); assert.equal((await v.getMyVerification(s.repo, s.emp.userId, { now: later })).canSubmit, true);
  assert.ok(s.w.notes.some((n) => n.userId === s.emp.userId && /Reason number 1/.test(n.body)));
});
test('admin can grant or revoke the badge directly; both leave an audit row and notify; repeats are refused', async () => {
  const s = setup(); await v.setEmployerBadge(s.repo, s.admin, s.emp.employerId, true, 'Confirmed by phone call.', { now: NOW });
  assert.equal(s.w.employers.get(s.emp.userId)!.verified, true); await rejects(v.setEmployerBadge(s.repo, s.admin, s.emp.employerId, true, 'Again please.'), 409);
  await v.setEmployerBadge(s.repo, s.admin, s.emp.employerId, false, 'Company reported as a scam by two partners.', { now: NOW });
  assert.equal(s.w.employers.get(s.emp.userId)!.verified, false); assert.deepEqual(s.w.verifs.map((x) => x.status), ['APPROVED', 'REVOKED']);
  assert.ok(s.w.notes.some((n) => n.userId === s.emp.userId && /scam/.test(n.body))); await rejects(v.setEmployerBadge(s.repo, s.admin, 'nope', true, 'Some reason here.'), 404);
  assert.equal(s.w.verifs.length, 2); assert.equal((await v.getMyVerification(s.repo, s.emp.userId, { now: NOW })).canSubmit, true, 'audit rows do not count against the request limit');
});
test('changing the company name or website removes the badge; harmless edits keep it', async () => {
  const s = setup({ verified: true });
  let r = await v.updateEmployerProfile(s.repo, s.emp.userId, { description: 'We build learning tools for schools, now also for colleges.', industry: 'EdTech' } as never);
  assert.equal(r.verificationReset, false); assert.equal(s.w.employers.get(s.emp.userId)!.verified, true);
  r = await v.updateEmployerProfile(s.repo, s.emp.userId, { website: 'https://acme.example/team' }); assert.equal(r.verificationReset, false, 'same domain');
  r = await v.updateEmployerProfile(s.repo, s.emp.userId, { companyName: 'Acme Holdings' }); assert.equal(r.verificationReset, true); assert.equal(s.w.employers.get(s.emp.userId)!.verified, false);
  assert.ok(s.w.notes.some((n) => n.userId === s.emp.userId && /badge was removed/.test(n.body) && n.link === '/employer#company'), 'the link points at the company panel, which exists');
  const n = s.w.notes.length; r = await v.updateEmployerProfile(s.repo, s.emp.userId, { companyName: 'Another Name' }); assert.equal(r.verificationReset, false); assert.equal(s.w.notes.length, n, 'nothing to remove, no notification');
});
test('a pending request is flagged when the profile changed after submission; employer list filters', async () => {
  const s = setup(); const other = s.w.addEmployer('Other Co', true); await v.submitVerification(s.repo, s.emp.userId, { message: MSG }, { now: NOW });
  await v.updateEmployerProfile(s.repo, s.emp.userId, { website: 'https://totally-different.example' });
  assert.equal((await v.adminListVerifications(s.repo, { page: 1, pageSize: 10 })).items[0].profileChangedSinceSubmission, true);
  assert.deepEqual((await v.adminListEmployers(s.repo, { verified: true, page: 1, pageSize: 10 })).items.map((e) => e.companyName), ['Other Co']);
  const all = await v.adminListEmployers(s.repo, { page: 1, pageSize: 10 }); assert.equal(all.total, 2); assert.equal(all.items.find((e) => e.id === s.emp.employerId)!.hasPending, true); void other;
});

test('two admins deciding at the same moment: the loser gets a 409, and nothing is applied or sent twice', async () => {
  const s = setup(); const { request } = await v.submitVerification(s.repo, s.emp.userId, { message: MSG }, { now: NOW });
  // Admin B read the request while it was still PENDING (stale read); admin A then approved it before B's decision reached the database.
  const stale = await s.repo.getRequest(request.id);
  await v.decideVerification(s.repo, s.admin, request.id, { decision: 'APPROVE', note: null }, { now: NOW });
  const racing = Object.create(s.repo) as typeof s.repo; racing.getRequest = async () => stale; // the service sees PENDING, the database no longer does
  const before = s.w.notes.length;
  await rejects(v.decideVerification(racing, s.admin, request.id, { decision: 'REJECT', note: 'Rejecting at the same time.' }, { now: NOW }), 409, /already decided/);
  assert.equal(s.w.employers.get(s.emp.userId)!.verified, true, 'the first decision stands'); assert.equal(s.w.notes.length, before, 'the employer is not told two different things');
  assert.equal(s.w.verifs.find((x) => x.id === request.id)!.status, 'APPROVED');
});
