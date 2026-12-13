import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from './phase6Memory';
import { MemModerationRepo } from './phase7Memory';
import * as mod from '../services/moderationService';
import * as opp from '../services/opportunityService';
import { adminListingQuerySchema, moderationActionSchema, reportInputSchema } from '../lib/moderationSchema';
import { opportunityCreateSchema, opportunityQuerySchema } from '../lib/opportunitySchema';
import { AppError } from '../lib/errors';

const rejects = (p: Promise<unknown>, status: number, re?: RegExp) => assert.rejects(p, (e: unknown) => e instanceof AppError && e.status === status && (!re || re.test(e.message)));
const NOW = new Date('2026-03-10T09:00:00Z');
const input = (over: Record<string, unknown> = {}) => opportunityCreateSchema.parse({ type: 'JOB', title: 'Junior Developer', category: 'Development', location: 'Lahore', description: 'Build and maintain web interfaces with a friendly team.'.padEnd(60, '.'), skills: ['React'], deadline: '2026-04-30', ...over });

function setup() {
  const w = new World(); const mrepo = new MemModerationRepo(w); const orepo = w.opportunityRepo(); const admin = w.addAdmin();
  const emp = w.addEmployer('Acme Labs'); const students = [1, 2, 3, 4].map((i) => w.addUser('s', `Student ${i}`));
  const make = async (over: Record<string, unknown> = {}) => (await opp.createListing(orepo, emp.userId, input(over), { now: NOW })).listing;
  return { w, mrepo, orepo, admin, emp, students, make };
}
const rep = (reason = 'SCAM') => ({ reason, details: null });

test('validation: OTHER needs details; remove and close need a reason; restore does not', () => {
  assert.equal(reportInputSchema.safeParse({ reason: 'SCAM' }).success, true); assert.equal(reportInputSchema.safeParse({ reason: 'OTHER' }).success, false); assert.equal(reportInputSchema.safeParse({ reason: 'OTHER', details: 'Asks for payment up front' }).success, true); assert.equal(reportInputSchema.safeParse({ reason: 'SPAMMY' }).success, false);
  assert.equal(moderationActionSchema.safeParse({ action: 'REMOVE' }).success, false); assert.equal(moderationActionSchema.safeParse({ action: 'REMOVE', note: 'too short' }).success, false); assert.equal(moderationActionSchema.safeParse({ action: 'REMOVE', note: 'Asks candidates to pay a fee.' }).success, true);
  assert.equal(moderationActionSchema.safeParse({ action: 'CLOSE' }).success, false); assert.equal(moderationActionSchema.safeParse({ action: 'RESTORE' }).success, true); assert.equal(moderationActionSchema.safeParse({ action: 'DELETE', note: 'x'.repeat(20) }).success, false);
  const q = adminListingQuerySchema.parse({ reported: 'true', pageSize: '20' }); assert.equal(q.reported, true); assert.equal(adminListingQuerySchema.safeParse({ pageSize: '500' }).success, false);
});

test('reporting: one report per student, drafts and removed listings cannot be reported, daily cap, admins alerted at 3 reports once', async () => {
  const s = setup(); const l = await s.make(); const draft = await s.make({ status: 'DRAFT', title: 'Draft role here' });
  await mod.reportListing(s.mrepo, s.students[0], l.id, rep()); await rejects(mod.reportListing(s.mrepo, s.students[0], l.id, rep()), 409, /already reported/); assert.equal(s.w.reports.length, 1);
  await rejects(mod.reportListing(s.mrepo, s.students[1], draft.id, rep()), 404); await rejects(mod.reportListing(s.mrepo, s.students[1], 'missing', rep()), 404);
  assert.equal(s.w.notes.filter((n) => n.userId === s.admin).length, 0);
  await mod.reportListing(s.mrepo, s.students[1], l.id, rep('MISLEADING')); await mod.reportListing(s.mrepo, s.students[2], l.id, rep('DUPLICATE'));
  assert.deepEqual(s.w.notes.filter((n) => n.userId === s.admin).map((n) => n.title), ['Listing needs review']);
  await mod.reportListing(s.mrepo, s.students[3], l.id, rep()); assert.equal(s.w.notes.filter((n) => n.userId === s.admin).length, 1, 'no second alert');
  const spammer = s.w.addUser('s', 'Spammer'); for (let i = 0; i < mod.MAX_REPORTS_PER_DAY; i++) { const x = await s.make({ title: `Listing number ${i}` }); await mod.reportListing(s.mrepo, spammer, x.id, rep(), { now: new Date() }); }
  const extra = await s.make({ title: 'One more listing' }); await rejects(mod.reportListing(s.mrepo, spammer, extra.id, rep(), { now: new Date() }), 429);
});

test('removing a listing hides it everywhere public, resolves reports, tells the employer, keeps applications, blocks reopening', async () => {
  const s = setup(); const l = await s.make(); const other = await s.make({ title: 'Another open role' });
  await opp.applyTo(s.orepo, s.students[0], l.id, { coverLetter: null, sharePortfolio: false }, { now: NOW }); await opp.setSaved(s.orepo, s.students[1], l.id, true);
  await mod.reportListing(s.mrepo, s.students[2], l.id, rep()); await mod.reportListing(s.mrepo, s.students[3], l.id, rep('MISLEADING'));
  const q = (o = {}) => opportunityQuerySchema.parse(o);
  assert.equal((await opp.searchOpportunities(s.orepo, q(), null, { now: NOW })).total, 2);
  const res = await mod.moderateListing(s.mrepo, s.admin, l.id, { action: 'REMOVE', note: 'Asks candidates to pay a fee.' }, { now: NOW });
  assert.equal(res.listing.moderation, 'REMOVED'); assert.deepEqual(res.reports.map((r) => r.status), ['ACTIONED', 'ACTIONED']);
  assert.deepEqual((await opp.searchOpportunities(s.orepo, q(), null, { now: NOW })).items.map((i) => i.id), [other.id]); assert.deepEqual((await opp.searchOpportunities(s.orepo, q(), null, { now: NOW })).categories, ['Development']);
  await rejects(opp.getOpportunity(s.orepo, l.id, null, { now: NOW }), 404); await rejects(opp.applyTo(s.orepo, s.students[3], l.id, { coverLetter: null, sharePortfolio: false }, { now: NOW }), 404);
  await rejects(opp.setSaved(s.orepo, s.students[3], l.id, true), 404); assert.deepEqual(await opp.setSaved(s.orepo, s.students[1], l.id, false), { saved: false }, 'un-saving still works'); assert.equal((await opp.mySaved(s.orepo, s.students[1], { now: NOW })).length, 0);
  await rejects(mod.reportListing(s.mrepo, s.students[3], l.id, rep()), 404);
  const note = s.w.notes.find((n) => n.userId === s.emp.userId && /was removed/.test(n.title))!; assert.match(note.body, /pay a fee/); assert.match(note.link, /\/edit$/);
  const mine = await opp.employerListings(s.orepo, s.emp.userId, { now: NOW }); const row = mine.listings.find((x) => x.id === l.id)!; assert.equal(row.moderationNote, 'Asks candidates to pay a fee.'); assert.equal(row.expired, false); assert.equal(row.removed, true);
  assert.equal((await opp.employerListing(s.orepo, s.emp.userId, l.id, { now: NOW })).listing.moderationNote, 'Asks candidates to pay a fee.');
  assert.equal((await opp.setListingStatus(s.orepo, s.emp.userId, l.id, 'OPEN', { now: NOW })).listing.removed, true, 'asking for OPEN on an already-open removed listing changes nothing');
  await opp.setListingStatus(s.orepo, s.emp.userId, l.id, 'CLOSED', { now: NOW });
  await rejects(opp.setListingStatus(s.orepo, s.emp.userId, l.id, 'OPEN', { now: NOW }), 409, /removed by a moderator/); // closing then reopening must not get around the removal
  await opp.updateListing(s.orepo, s.emp.userId, l.id, { title: 'Corrected title here' }, { now: NOW }); // the employer may still edit
  const apps = await opp.myApplications(s.orepo, s.students[0], { now: NOW }); assert.equal(apps.length, 1, 'applications are kept'); assert.equal(apps[0].opportunity.removed, true); assert.equal(apps[0].opportunity.acceptingApplications, false);
  assert.equal((await opp.listApplicants(s.orepo, s.emp.userId, l.id)).applicants.length, 1);
  await rejects(mod.moderateListing(s.mrepo, s.admin, l.id, { action: 'REMOVE', note: 'Removing twice now.' }), 409, /already removed/);
});
test('restoring brings the listing back; closing is separate from removing', async () => {
  const s = setup(); const l = await s.make();
  await rejects(mod.moderateListing(s.mrepo, s.admin, l.id, { action: 'RESTORE' }), 409, /not removed/);
  await mod.moderateListing(s.mrepo, s.admin, l.id, { action: 'REMOVE', note: 'Looks like a duplicate post.' }, { now: NOW });
  const r = await mod.moderateListing(s.mrepo, s.admin, l.id, { action: 'RESTORE', note: null }, { now: NOW }); assert.equal(r.listing.moderation, 'CLEAR'); assert.equal(r.listing.moderationNote, null);
  assert.equal((await opp.searchOpportunities(s.orepo, opportunityQuerySchema.parse({}), null, { now: NOW })).total, 1); assert.ok(s.w.notes.some((n) => n.userId === s.emp.userId && /restored/.test(n.title)));
  const c = await mod.moderateListing(s.mrepo, s.admin, l.id, { action: 'CLOSE', note: 'Position was already filled.' }, { now: NOW }); assert.equal(c.listing.status, 'CLOSED'); assert.equal(c.listing.moderation, 'CLEAR');
  await rejects(mod.moderateListing(s.mrepo, s.admin, l.id, { action: 'CLOSE', note: 'Closing it a second time.' }), 409, /open listing/);
  assert.equal((await opp.setListingStatus(s.orepo, s.emp.userId, l.id, 'OPEN', { now: NOW })).listing.status, 'OPEN', 'closing is reversible by the employer; removal is not');
  await rejects(mod.moderateListing(s.mrepo, s.admin, 'missing', { action: 'RESTORE' }), 404);
});
test('dismissing reports leaves the listing public; the admin queue lists most-reported first and filters', async () => {
  const s = setup(); const a = await s.make({ title: 'Quiet listing here' }); const b = await s.make({ title: 'Reported listing' });
  await mod.reportListing(s.mrepo, s.students[0], b.id, rep()); await mod.reportListing(s.mrepo, s.students[1], b.id, rep());
  const list = await mod.adminListings(s.mrepo, adminListingQuerySchema.parse({})); assert.deepEqual(list.items.map((i) => i.id), [b.id, a.id]); assert.equal(list.items[0].openReports, 2); assert.equal(list.items[0].company.email, `${s.emp.userId}@example.test`);
  assert.deepEqual((await mod.adminListings(s.mrepo, adminListingQuerySchema.parse({ reported: 'true' }))).items.map((i) => i.id), [b.id]);
  assert.deepEqual(await mod.dismissReports(s.mrepo, s.admin, b.id), { dismissed: 2 }); assert.equal((await mod.adminListingDetail(s.mrepo, b.id)).listing.moderation, 'CLEAR');
  assert.equal((await opp.searchOpportunities(s.orepo, opportunityQuerySchema.parse({}), null, { now: NOW })).total, 2);
  assert.equal((await mod.adminListings(s.mrepo, adminListingQuerySchema.parse({ q: 'reported' }))).total, 1); await rejects(mod.dismissReports(s.mrepo, s.admin, 'x'), 404);
  await mod.moderateListing(s.mrepo, s.admin, a.id, { action: 'REMOVE', note: 'Test removal for filter.' }); assert.deepEqual((await mod.adminListings(s.mrepo, adminListingQuerySchema.parse({ moderation: 'REMOVED' }))).items.map((i) => i.id), [a.id]);
});
