// Cross-module scenarios: the real services of Phase 6 and 7 working together on one shared in-memory world.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from './phase6Memory';
import { MemAssistantRepo, MemCandidateRepo, MemModerationRepo, MemVerificationRepo } from './phase7Memory';
import * as opp from '../services/opportunityService';
import * as ver from '../services/employerVerificationService';
import * as cand from '../services/candidateService';
import * as mod from '../services/moderationService';
import * as ai from '../services/aiAssistantService';
import { opportunityCreateSchema, opportunityQuerySchema } from '../lib/opportunitySchema';
import { candidateQuerySchema } from '../lib/candidateSchema';
import { adminListingQuerySchema } from '../lib/moderationSchema';
import { indexKnowledge, loadKnowledge } from '../lib/careerKnowledge';
import { AppError } from '../lib/errors';

const NOW = new Date('2026-03-10T09:00:00Z'); const ix = indexKnowledge(loadKnowledge());
const rejects = (p: Promise<unknown>, status: number) => assert.rejects(p, (e: unknown) => e instanceof AppError && e.status === status);
const listing = (title: string, skills: string[]) => opportunityCreateSchema.parse({ type: 'JOB', title, category: 'Development', location: 'Lahore', description: 'Build and maintain web interfaces with a friendly team.'.padEnd(60, '.'), skills, deadline: '2026-06-30' });

// The assistant repository reads the same listings the public sees: open, not removed.
class WorldAssistantRepo extends MemAssistantRepo {
  constructor(private w: World) { super(); }
  override async openListings(limit: number) { return this.w.opps.filter((o) => o.status === 'OPEN' && o.moderation === 'CLEAR').slice(0, limit).map((o) => ({ id: o.id, title: o.title, company: o.employer.companyName, type: o.type, skills: o.skills })); }
}
function world() {
  const w = new World(); w.clock = NOW; const admin = w.addAdmin();
  const emp = w.addEmployer('Acme Labs', false); w.profileExtra.set(emp.employerId, { website: 'https://acme.example', description: 'We build learning tools for schools across the region.' }); w.users.get(emp.userId)!.email = 'hr@acme.example';
  const student = w.addUser('s', 'Ana Student'); w.setSkills(student, [{ name: 'HTML', level: 3 }, { name: 'JavaScript', level: 4, source: 'assessment' }]);
  w.profiles.set(student, { headline: 'Frontend learner', bio: 'I like building things.', location: 'Lahore', education: 'BSc CS', githubUrl: 'https://github.com/ana', linkedinUrl: null, openToWork: true });
  const a = new WorldAssistantRepo(w); a.now = NOW; a.facts_[student] = { fullName: 'Ana Student', skills: w.skills.get(student)!, enrollments: [], certificates: 0, applications: 0, portfolio: null };
  a.courses = [{ slug: 'frontend-development', title: 'Frontend Development' }, { slug: 'web-development', title: 'Web Development' }]; a.assessments = ['javascript-fundamentals'];
  return { w, admin, emp, student, orepo: w.opportunityRepo(), vrepo: new MemVerificationRepo(w), crepo: new MemCandidateRepo(w), mrepo: new MemModerationRepo(w), arepo: a };
}

test('hiring flow: unverified employer is locked out, verification unlocks search, consent decides who is found, an invitation reaches the student', async () => {
  const s = world(); const q = candidateQuerySchema.parse({ skills: 'JavaScript' });
  await rejects(cand.searchCandidates(s.crepo, s.emp.userId, q), 403);
  await ver.submitVerification(s.vrepo, s.emp.userId, { message: 'Our registration number is on the website footer; contact hr@acme.example.' }, { now: NOW });
  const pending = await ver.adminListVerifications(s.vrepo, { status: 'PENDING', page: 1, pageSize: 10 }); assert.equal(pending.items[0].signals.domainMatches, true);
  await rejects(cand.searchCandidates(s.crepo, s.emp.userId, q), 403); // asking is not the same as being verified
  await ver.decideVerification(s.vrepo, s.admin, pending.items[0].id, { decision: 'APPROVE', note: null }, { now: NOW });
  assert.equal((await cand.searchCandidates(s.crepo, s.emp.userId, q)).total, 0, 'the student has not opted in, so nobody is found');
  s.w.discoverable.add(s.student); // the student switches "let verified employers find me" on
  const found = await cand.searchCandidates(s.crepo, s.emp.userId, q); assert.deepEqual(found.items.map((i) => i.userId), [s.student]); assert.ok(!JSON.stringify(found).includes('example.test'));
  const job = (await opp.createListing(s.orepo, s.emp.userId, listing('Frontend Developer', ['React', 'JavaScript']), { now: NOW })).listing;
  const ranked = await cand.searchCandidates(s.crepo, s.emp.userId, candidateQuerySchema.parse({ listingId: job.id })); assert.equal(ranked.items[0].match!.percent, 50);
  await cand.inviteCandidate(s.crepo, s.emp.userId, s.student, { message: 'We liked your profile and would like to talk about a frontend role.', listingId: job.id }, { now: NOW });
  const inv = await cand.myInvitations(s.crepo, s.student); assert.equal(inv.length, 1); assert.equal(inv[0].company.verified, true); assert.equal(inv[0].listingTitle, 'Frontend Developer');
  assert.ok(s.w.notes.some((n) => n.userId === s.student && n.link === '/student/applications?tab=invitations'));
  // The student then applies through the normal Phase 6 flow, and the employer sees the application.
  await opp.applyTo(s.orepo, s.student, job.id, { coverLetter: 'Thank you for the invitation.', sharePortfolio: false }, { now: NOW });
  assert.equal((await opp.listApplicants(s.orepo, s.emp.userId, job.id)).applicants.length, 1);
  // Withdrawing consent removes the student from search and blocks new invitations at once.
  s.w.discoverable.delete(s.student); assert.equal((await cand.searchCandidates(s.crepo, s.emp.userId, q)).total, 0); await rejects(cand.inviteCandidate(s.crepo, s.emp.userId, s.student, { message: 'Another message that is long enough.' }, { now: new Date(NOW.getTime() + 30 * 86_400_000) }), 404);
  // Revoking the badge ends the employer's access immediately, and the company is told why.
  await ver.setEmployerBadge(s.vrepo, s.admin, s.emp.employerId, false, 'Company reported as fraudulent by partners.', { now: NOW }); s.w.discoverable.add(s.student);
  await rejects(cand.searchCandidates(s.crepo, s.emp.userId, q), 403); assert.ok(s.w.notes.some((n) => n.userId === s.emp.userId && /fraudulent/.test(n.body)));
  assert.equal((await opp.getOpportunity(s.orepo, job.id, null, { now: NOW })).company.verified, false, 'students see the Unverified label again');
});

test('moderation flow: reports reach admins, removal hides the listing publicly and from recommendations, restore brings it back', async () => {
  const s = world(); s.w.employers.get(s.emp.userId)!.verified = true;
  const bad = (await opp.createListing(s.orepo, s.emp.userId, listing('Easy money data entry', ['Git', 'SQL']), { now: NOW })).listing; const fine = (await opp.createListing(s.orepo, s.emp.userId, listing('Honest frontend role', ['React', 'Git']), { now: NOW })).listing;
  const students = [1, 2, 3].map((i) => s.w.addUser('s', `Reporter ${i}`)); const q = opportunityQuerySchema.parse({});
  const skillsRecommended = async () => (await ai.recommendationsFor(s.arepo, s.student, undefined, { ix })).recommendations.map((r) => r.skill);
  assert.ok((await skillsRecommended()).includes('SQL'), 'SQL is recommended while the listing is public');
  for (const u of students) await mod.reportListing(s.mrepo, u, bad.id, { reason: 'SCAM', details: null });
  assert.equal(s.w.notes.filter((n) => n.userId === s.admin && /needs review/.test(n.title)).length, 1);
  assert.equal((await mod.adminListings(s.mrepo, adminListingQuerySchema.parse({ reported: 'true' }))).items[0].id, bad.id);
  await mod.moderateListing(s.mrepo, s.admin, bad.id, { action: 'REMOVE', note: 'Asks candidates to pay a fee before the interview.' }, { now: NOW });
  assert.deepEqual((await opp.searchOpportunities(s.orepo, q, null, { now: NOW })).items.map((i) => i.id), [fine.id]); await rejects(opp.getOpportunity(s.orepo, bad.id, null, { now: NOW }), 404);
  assert.ok(!(await skillsRecommended()).includes('SQL'), 'a removed listing no longer drives recommendations');
  const note = s.w.notes.find((n) => n.userId === s.emp.userId && /removed/.test(n.title))!; assert.match(note.body, /pay a fee/);
  await mod.moderateListing(s.mrepo, s.admin, bad.id, { action: 'RESTORE', note: 'Employer clarified the terms.' }, { now: NOW });
  assert.equal((await opp.searchOpportunities(s.orepo, q, null, { now: NOW })).total, 2); assert.ok((await skillsRecommended()).includes('SQL'));
});

test('assistant works from live data: recommendations and answers agree, and it labels built-in answers', async () => {
  const s = world(); s.w.employers.get(s.emp.userId)!.verified = true;
  await opp.createListing(s.orepo, s.emp.userId, listing('Frontend Developer', ['React', 'JavaScript', 'HTML & CSS', 'Git']), { now: NOW }); await opp.createListing(s.orepo, s.emp.userId, listing('Frontend Intern', ['React', 'Git']), { now: NOW });
  const recs = await ai.recommendationsFor(s.arepo, s.student, undefined, { ix }); assert.equal(recs.recommendations[0].skill, 'Git'); assert.equal(recs.basis.inferredRole!.key, 'frontend-developer');
  const r = await ai.chat(s.arepo, { provider: 'none' }, s.student, { message: 'What should I learn next?' }, { now: NOW, ix });
  assert.equal(r.reply.source, 'LOCAL_FALLBACK'); assert.match(r.reply.content, /1\. Git/); assert.match(r.reply.content, /2 open listings ask for it/); assert.equal(ai.assistantStatus({ provider: 'none' }).mode, 'local');
  const jobs = await ai.chat(s.arepo, { provider: 'none' }, s.student, { conversationId: r.conversationId, message: 'Which jobs fit me?' }, { now: NOW, ix }); assert.match(jobs.reply.content, /Frontend Developer at Acme Labs.*(75|50)% match/);
});
