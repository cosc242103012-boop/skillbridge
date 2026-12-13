import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from './phase6Memory';
import { MemCandidateRepo } from './phase7Memory';
import * as cand from '../services/candidateService';
import * as opp from '../services/opportunityService';
import { candidateQuerySchema, discoverabilitySchema, inviteInputSchema, inviteStatusSchema, INVITE_COOLDOWN_DAYS, MAX_INVITES_PER_DAY } from '../lib/candidateSchema';
import { opportunityCreateSchema } from '../lib/opportunitySchema';
import { AppError } from '../lib/errors';

const rejects = (p: Promise<unknown>, status: number, re?: RegExp) => assert.rejects(p, (e: unknown) => e instanceof AppError && e.status === status && (!re || re.test(e.message)));
const NOW = new Date('2026-03-10T09:00:00Z'); const MSG = 'We liked your portfolio and would like to talk about a frontend role.';
const q = (o: Record<string, unknown> = {}) => candidateQuerySchema.parse(o);

function setup() {
  const w = new World(); w.clock = NOW; const repo = new MemCandidateRepo(w); const orepo = w.opportunityRepo();
  const emp = w.addEmployer('Acme Labs', true); const unverified = w.addEmployer('Shady Co', false);
  const mk = (name: string, o: { skills?: [string, number, string?][]; discoverable?: boolean; headline?: string; location?: string; education?: string; openToWork?: boolean; updated?: number } = {}) => {
    const id = w.addUser('s', name);
    w.setSkills(id, (o.skills ?? []).map(([n, l, src]) => ({ name: n, level: l, source: src ?? 'self' })));
    w.profiles.set(id, { headline: o.headline ?? null, bio: `${name} bio text`, location: o.location ?? null, education: o.education ?? null, githubUrl: 'https://github.com/x', linkedinUrl: null, openToWork: o.openToWork ?? true });
    if (o.discoverable !== false) w.discoverable.add(id); w.studentUpdated.set(id, o.updated ?? 0); return id;
  };
  return { w, repo, orepo, emp, unverified, mk };
}

test('validation: skills list parsing and caps, page limits, boolean flags, invitation text', () => {
  assert.deepEqual(q({ skills: 'react, css ,,git' }).skills, ['react', 'css', 'git']); assert.equal(q({}).openToWork, true); assert.equal(q({ openToWork: 'false' }).openToWork, false); assert.equal(q({ assessedOnly: 'true' }).assessedOnly, true);
  assert.equal(candidateQuerySchema.safeParse({ skills: Array(9).fill('x').join(',') }).success, false); assert.equal(candidateQuerySchema.safeParse({ page: '21' }).success, false); assert.equal(candidateQuerySchema.safeParse({ pageSize: '100' }).success, false); assert.equal(candidateQuerySchema.safeParse({ minLevel: '6' }).success, false); assert.equal(candidateQuerySchema.safeParse({ openToWork: 'maybe' }).success, false);
  assert.equal(inviteInputSchema.safeParse({ message: 'hi' }).success, false); assert.equal(inviteInputSchema.parse({ message: MSG, listingId: '' }).listingId, undefined); assert.equal(inviteStatusSchema.safeParse({ status: 'SENT' }).success, false);
  assert.equal(discoverabilitySchema.safeParse({}).success, false); assert.equal(discoverabilitySchema.safeParse({ discoverable: true }).success, true);
});

test('only verified employers can search; unverified and non-employers are refused', async () => {
  const s = setup(); s.mk('Ana', { skills: [['React', 3]] });
  await rejects(cand.searchCandidates(s.repo, s.unverified.userId, q()), 403, /verified employers/); await rejects(cand.searchCandidates(s.repo, 'student-id', q()), 404);
  assert.equal((await cand.searchCandidates(s.repo, s.emp.userId, q())).total, 1);
  s.w.employers.get(s.emp.userId)!.verified = false; await rejects(cand.searchCandidates(s.repo, s.emp.userId, q()), 403); // losing the badge ends access at once
  await rejects(cand.candidateProfile(s.repo, s.unverified.userId, 'x'), 403); await rejects(cand.inviteCandidate(s.repo, s.unverified.userId, 'x', { message: MSG }), 403); await rejects(cand.saveCandidate(s.repo, s.unverified.userId, 'x', true), 403);
});

test('consent: students who have not opted in, are suspended, or turned it off never appear anywhere', async () => {
  const s = setup(); const on = s.mk('Visible', { skills: [['React', 3]] }); const off = s.mk('Hidden', { skills: [['React', 3]], discoverable: false }); const sus = s.mk('Suspended', { skills: [['React', 3]] }); s.w.suspended.add(sus);
  const r = await cand.searchCandidates(s.repo, s.emp.userId, q()); assert.deepEqual(r.items.map((i) => i.userId), [on]);
  await rejects(cand.candidateProfile(s.repo, s.emp.userId, off), 404); await rejects(cand.candidateProfile(s.repo, s.emp.userId, sus), 404); await rejects(cand.inviteCandidate(s.repo, s.emp.userId, off, { message: MSG }), 404); await rejects(cand.saveCandidate(s.repo, s.emp.userId, off, true), 404);
  await cand.saveCandidate(s.repo, s.emp.userId, on, true, 'Strong React'); assert.equal((await cand.savedCandidates(s.repo, s.emp.userId)).items.length, 1);
  s.w.discoverable.delete(on); assert.equal((await cand.savedCandidates(s.repo, s.emp.userId)).items.length, 0, 'saved candidates vanish when the student withdraws consent'); await rejects(cand.candidateProfile(s.repo, s.emp.userId, on), 404);
});
test('no email or contact detail is ever returned; private portfolios are not linked', async () => {
  const s = setup(); const id = s.mk('Ana', { skills: [['React', 3]] }); s.w.portfolioRepo().create(id, { slug: 'ana', title: 'Ana', about: null });
  const search = await cand.searchCandidates(s.repo, s.emp.userId, q()); const profile = await cand.candidateProfile(s.repo, s.emp.userId, id);
  for (const out of [search, profile]) { const j = JSON.stringify(out); assert.ok(!j.includes('example.test') && !/email/i.test(j), 'no email'); }
  assert.equal(search.items[0].portfolioSlug, null, 'private portfolio is not exposed'); await new Promise((r) => setTimeout(r, 1));
  s.w.portfolios[0].isPublic = true; assert.equal((await cand.searchCandidates(s.repo, s.emp.userId, q())).items[0].portfolioSlug, 'ana');
});

test('filters: skills (all of them), minimum level, assessed only, text, location, education, open to work', async () => {
  const s = setup();
  const a = s.mk('Ana Frontend', { skills: [['React', 4, 'assessment'], ['CSS', 3]], headline: 'Frontend learner', location: 'Lahore', education: 'BSc Computer Science' });
  const b = s.mk('Bo Backend', { skills: [['React', 2], ['Node.js', 4]], location: 'Karachi', education: 'BSc Software Engineering' });
  const c = s.mk('Cy Closed', { skills: [['React', 5], ['CSS', 5]], openToWork: false });
  const ids = async (o: Record<string, unknown>) => (await cand.searchCandidates(s.repo, s.emp.userId, q(o))).items.map((i) => i.userId).sort();
  assert.deepEqual(await ids({ skills: 'react' }), [a, b].sort()); assert.deepEqual(await ids({ skills: 'react,css' }), [a], 'every listed skill is required');
  assert.deepEqual(await ids({ skills: 'react', minLevel: 3 }), [a]); assert.deepEqual(await ids({ skills: 'react', assessedOnly: 'true' }), [a]);
  assert.deepEqual(await ids({ skills: 'react,css', openToWork: 'false' }), [a, c].sort()); assert.deepEqual(await ids({ q: 'backend' }), [b]); assert.deepEqual(await ids({ q: 'node' }), [b]);
  assert.deepEqual(await ids({ location: 'lahore' }), [a]); assert.deepEqual(await ids({ education: 'software' }), [b]); assert.deepEqual(await ids({ skills: 'rust' }), []);
  const r = await cand.searchCandidates(s.repo, s.emp.userId, q({ skills: 'react' })); assert.equal(r.items.find((i) => i.userId === a)!.skills.find((x) => x.name === 'React')!.verified, true); assert.equal(r.items.find((i) => i.userId === b)!.skills[0].verified, false);
});
test('matching against one of my listings ranks by skill match, paginates after ranking, and rejects other employers listings', async () => {
  const s = setup(); const other = s.w.addEmployer('Other Co', true);
  const mine = (await opp.createListing(s.orepo, s.emp.userId, opportunityCreateSchema.parse({ type: 'JOB', title: 'Frontend Developer', category: 'Development', location: 'Lahore', description: 'd'.repeat(60), skills: ['React', 'CSS', 'Git', 'TypeScript'] }), { now: NOW })).listing;
  const theirs = (await opp.createListing(s.orepo, other.userId, opportunityCreateSchema.parse({ type: 'JOB', title: 'Someone elses role', category: 'Development', location: 'Lahore', description: 'd'.repeat(60), skills: ['Go'] }), { now: NOW })).listing;
  const low = s.mk('Low', { skills: [['React', 3]], updated: 3 }); const high = s.mk('High', { skills: [['React', 3], ['CSS', 3], ['Git', 3], ['TypeScript', 3]], updated: 1 }); const mid = s.mk('Mid', { skills: [['React', 3], ['CSS', 3]], updated: 2 });
  const r = await cand.searchCandidates(s.repo, s.emp.userId, q({ listingId: mine.id })); assert.deepEqual(r.items.map((i) => i.userId), [high, mid, low]); assert.deepEqual(r.items.map((i) => i.match!.percent), [100, 50, 25]); assert.equal(r.matchingAgainst!.title, 'Frontend Developer');
  const p2 = await cand.searchCandidates(s.repo, s.emp.userId, q({ listingId: mine.id, pageSize: 1, page: 2 })); assert.deepEqual(p2.items.map((i) => i.userId), [mid]); assert.equal(p2.totalPages, 3);
  assert.deepEqual((await cand.searchCandidates(s.repo, s.emp.userId, q({ listingId: mine.id, sort: 'recent' }))).items.map((i) => i.userId), [low, mid, high]);
  await rejects(cand.searchCandidates(s.repo, s.emp.userId, q({ listingId: theirs.id })), 404);
});

test('candidate profile shows the shareable details and invitation state', async () => {
  const s = setup(); const id = s.mk('Ana', { skills: [['React', 3]], headline: 'Frontend learner' }); s.w.certs.push({ userId: id, certificateNo: 'SB-2026-AAAA-BBBB-X', courseTitle: 'Web Development', issuedAt: new Date() });
  const r = await cand.candidateProfile(s.repo, s.emp.userId, id, { now: NOW }); assert.equal(r.candidate.bio, 'Ana bio text'); assert.equal(r.candidate.githubUrl, 'https://github.com/x'); assert.equal(r.candidate.certificates.length, 1); assert.equal(r.canInvite, true);
  await cand.inviteCandidate(s.repo, s.emp.userId, id, { message: MSG }, { now: NOW }); const after = await cand.candidateProfile(s.repo, s.emp.userId, id, { now: NOW }); assert.equal(after.canInvite, false); assert.equal(after.invitedRecently, true);
});
test('invitations: notify the student, need an own open listing, cooldown, daily cap', async () => {
  const s = setup(); const id = s.mk('Ana', { skills: [['React', 3]] });
  const open = (await opp.createListing(s.orepo, s.emp.userId, opportunityCreateSchema.parse({ type: 'JOB', title: 'Frontend Developer', category: 'Development', location: 'Lahore', description: 'd'.repeat(60) }), { now: NOW })).listing;
  const closed = (await opp.createListing(s.orepo, s.emp.userId, opportunityCreateSchema.parse({ type: 'JOB', title: 'Closed role here', category: 'Development', location: 'Lahore', description: 'd'.repeat(60), status: 'DRAFT' }), { now: NOW })).listing;
  await rejects(cand.inviteCandidate(s.repo, s.emp.userId, id, { message: MSG, listingId: 'nope' }, { now: NOW }), 404); await rejects(cand.inviteCandidate(s.repo, s.emp.userId, id, { message: MSG, listingId: closed.id }, { now: NOW }), 409, /open listings/);
  await cand.inviteCandidate(s.repo, s.emp.userId, id, { message: MSG, listingId: open.id }, { now: NOW });
  const n = s.w.notes.find((x) => x.userId === id)!; assert.match(n.title, /Acme Labs would like to talk/); assert.match(n.body, /Frontend Developer/); assert.equal(n.link, '/student/applications?tab=invitations');
  await rejects(cand.inviteCandidate(s.repo, s.emp.userId, id, { message: MSG }, { now: NOW }), 409, new RegExp(`${INVITE_COOLDOWN_DAYS} days`));
  const later = new Date(NOW.getTime() + (INVITE_COOLDOWN_DAYS + 1) * 86_400_000); s.w.clock = later; await cand.inviteCandidate(s.repo, s.emp.userId, id, { message: MSG }, { now: later }); assert.equal(s.w.invites.length, 2);
  const s2 = setup(); for (let i = 0; i < MAX_INVITES_PER_DAY; i++) await cand.inviteCandidate(s2.repo, s2.emp.userId, s2.mk(`Student ${i}`), { message: MSG }, { now: NOW });
  await rejects(cand.inviteCandidate(s2.repo, s2.emp.userId, s2.mk('One too many'), { message: MSG }, { now: NOW }), 429, /at most 20/);
  const long = 'x'.repeat(300); const s3 = setup(); const sid = s3.mk('Z'); await cand.inviteCandidate(s3.repo, s3.emp.userId, sid, { message: long }, { now: NOW }); assert.ok(s3.w.notes[0].body.length <= 141 && s3.w.notes[0].body.endsWith('…'));
});
test('student side: sees only their own invitations, can mark seen or dismiss', async () => {
  const s = setup(); const ana = s.mk('Ana'); const bo = s.mk('Bo'); await cand.inviteCandidate(s.repo, s.emp.userId, ana, { message: MSG }, { now: NOW }); await cand.inviteCandidate(s.repo, s.emp.userId, bo, { message: `${MSG} (second)` }, { now: NOW });
  const mine = await cand.myInvitations(s.repo, ana); assert.equal(mine.length, 1); assert.equal(mine[0].company.name, 'Acme Labs'); assert.equal(mine[0].company.verified, true); assert.equal(mine[0].status, 'SENT'); assert.ok(!JSON.stringify(mine).includes('employerId'));
  const bosInvite = s.w.invites.find((i) => i.studentUserId === bo)!; await rejects(cand.setInvitationStatus(s.repo, ana, bosInvite.id, 'DISMISSED'), 404); assert.equal(bosInvite.status, 'SENT');
  await cand.setInvitationStatus(s.repo, ana, mine[0].id, 'SEEN'); assert.equal((await cand.myInvitations(s.repo, ana))[0].status, 'SEEN'); await cand.setInvitationStatus(s.repo, ana, mine[0].id, 'DISMISSED'); assert.equal((await cand.myInvitations(s.repo, ana))[0].status, 'DISMISSED'); await rejects(cand.setInvitationStatus(s.repo, ana, 'missing', 'SEEN'), 404);
});
