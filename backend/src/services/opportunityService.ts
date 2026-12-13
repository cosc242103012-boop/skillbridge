// Jobs and internships: public listing, applying, saving, and the employer side (listings and applicants).
// Every rule lives here and runs against a repository interface, so it is tested without a database.
import { AppError } from '../lib/errors';
import type { OpportunityQuery, OpportunityInput } from '../lib/opportunitySchema';
import {
  type AppStatus, dedupeSkills, deadlineFromDate, deadlineIsFuture, deadlineToDate, employerCanMove, employerNextStatuses,
  isAcceptingApplications, matchScore, STATUS_LABEL, studentCanWithdraw,
} from '../lib/opportunityRules';

export type OppType = 'JOB' | 'INTERNSHIP'; export type OppStatus = 'DRAFT' | 'OPEN' | 'CLOSED';
export const MAX_OPEN_LISTINGS = 25;
export const MATCH_SORT_WINDOW = 200;

export interface EmployerRec { id: string; userId: string; companyName: string; verified: boolean }
export interface OppRow {
  id: string; employerId: string; type: OppType; title: string; category: string; location: string; workMode: 'ONSITE' | 'REMOTE' | 'HYBRID';
  description: string; requirements: string[]; salaryRange: string | null; stipend: string | null; durationWeeks: number | null;
  deadline: Date | null; status: OppStatus; createdAt: Date; updatedAt: Date; skills: string[]; moderation: 'CLEAR' | 'REMOVED'; moderationNote: string | null;
  employer: { id: string; userId: string; companyName: string; verified: boolean; logoUrl: string | null; website: string | null; location: string | null; industry: string | null };
}
export type NewOpp = Pick<OppRow, 'type' | 'title' | 'category' | 'location' | 'workMode' | 'description' | 'requirements' | 'salaryRange' | 'stipend' | 'durationWeeks' | 'deadline' | 'status' | 'skills'>;
export interface AppRow { id: string; opportunityId: string; userId: string; coverLetter: string | null; status: AppStatus; employerNote: string | null; sharePortfolio: boolean; statusUpdatedAt: Date; appliedAt: Date }
export interface Applicant { userId: string; fullName: string; email: string; headline: string | null; location: string | null; education: string | null; githubUrl: string | null; linkedinUrl: string | null; openToWork: boolean; skills: { name: string; level: number }[]; portfolio: { slug: string; isPublic: boolean } | null }

export interface OpportunityRepo {
  employerForUser(userId: string): Promise<EmployerRec | null>;
  search(q: OpportunityQuery, now: Date, page: { skip: number; take: number }): Promise<{ rows: OppRow[]; total: number }>;
  categories(now: Date): Promise<string[]>;
  findById(id: string): Promise<OppRow | null>;
  listByEmployer(employerId: string): Promise<(OppRow & { applicationCount: number })[]>;
  countOpenByEmployer(employerId: string): Promise<number>;
  create(employerId: string, data: NewOpp): Promise<OppRow>;
  update(id: string, data: Partial<NewOpp>): Promise<OppRow>;
  remove(id: string): Promise<void>;
  applicationCountFor(opportunityId: string): Promise<number>;
  studentSkills(userId: string): Promise<string[]>;
  userName(userId: string): Promise<string>;
  portfolioInfo(userId: string): Promise<{ slug: string; isPublic: boolean } | null>;
  findApplication(opportunityId: string, userId: string): Promise<AppRow | null>;
  getApplication(id: string): Promise<(AppRow & { opportunity: OppRow }) | null>;
  /** Returns created=false (and the existing row) when the student already applied, even if two requests race. */
  createApplication(a: { opportunityId: string; userId: string; coverLetter: string | null; sharePortfolio: boolean }): Promise<{ rec: AppRow; created: boolean }>;
  updateApplication(id: string, patch: Partial<Pick<AppRow, 'status' | 'coverLetter' | 'employerNote' | 'sharePortfolio' | 'statusUpdatedAt' | 'appliedAt'>>): Promise<AppRow>;
  listApplicationsByUser(userId: string): Promise<(AppRow & { opportunity: OppRow })[]>;
  listApplicants(opportunityId: string): Promise<(AppRow & { applicant: Applicant })[]>;
  setSaved(userId: string, opportunityId: string, saved: boolean): Promise<void>;
  savedIds(userId: string, ids: string[]): Promise<Set<string>>;
  listSaved(userId: string): Promise<OppRow[]>;
  notify(userId: string, n: { type: 'APPLICATION' | 'OPPORTUNITY'; title: string; body: string; link: string }): Promise<void>;
}
type Clock = { now?: Date };
export interface Viewer { id: string; role: 'STUDENT' | 'EMPLOYER' | 'ADMIN' }

// ───────── public shapes ─────────
export function publicOpportunity(o: OppRow, now: Date) {
  return {
    id: o.id, type: o.type, title: o.title, category: o.category, location: o.location, workMode: o.workMode, description: o.description, requirements: o.requirements,
    salaryRange: o.salaryRange, stipend: o.stipend, durationWeeks: o.durationWeeks, deadline: deadlineToDate(o.deadline), status: o.status, skills: o.skills, postedAt: o.createdAt,
    acceptingApplications: isAcceptingApplications(o, now), removed: o.moderation === 'REMOVED',
    company: { name: o.employer.companyName, verified: o.employer.verified, logoUrl: o.employer.logoUrl, website: o.employer.website, location: o.employer.location, industry: o.employer.industry },
  };
}
const pageOf = <T>(items: T[], total: number, page: number, pageSize: number) => ({ items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });

// ───────── public browsing ─────────
export async function searchOpportunities(repo: OpportunityRepo, q: OpportunityQuery, viewer: Viewer | null, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const student = viewer?.role === 'STUDENT';
  const byMatch = q.sort === 'match' && student;
  const { rows, total } = byMatch ? await repo.search(q, now, { skip: 0, take: MATCH_SORT_WINDOW }) : await repo.search(q, now, { skip: (q.page - 1) * q.pageSize, take: q.pageSize });
  const mySkills = student ? await repo.studentSkills(viewer!.id) : [];
  let shaped = rows.map((o) => ({ ...publicOpportunity(o, now), match: student ? matchScore(mySkills, o.skills) : null }));
  if (byMatch) {
    shaped.sort((a, b) => (b.match?.percent ?? -1) - (a.match?.percent ?? -1) || b.postedAt.getTime() - a.postedAt.getTime());
    shaped = shaped.slice((q.page - 1) * q.pageSize, q.page * q.pageSize);
  }
  const saved = student ? await repo.savedIds(viewer!.id, shaped.map((s) => s.id)) : new Set<string>();
  const items = shaped.map((s) => ({ ...s, saved: saved.has(s.id) }));
  return { ...pageOf(items, total, q.page, q.pageSize), categories: await repo.categories(now), matchSortCapped: byMatch && total > MATCH_SORT_WINDOW };
}

export async function getOpportunity(repo: OpportunityRepo, id: string, viewer: Viewer | null, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const o = await repo.findById(id);
  if (!o || o.status === 'DRAFT' || o.moderation === 'REMOVED') throw new AppError(404, 'This listing was not found.'); // drafts and moderator-removed listings are never public
  const base = publicOpportunity(o, now);
  if (viewer?.role !== 'STUDENT') return { ...base, viewer: null };
  const [skills, app, saved] = await Promise.all([repo.studentSkills(viewer.id), repo.findApplication(id, viewer.id), repo.savedIds(viewer.id, [id])]);
  const portfolio = await repo.portfolioInfo(viewer.id);
  return { ...base, viewer: { saved: saved.has(id), application: app && { id: app.id, status: app.status, appliedAt: app.appliedAt }, match: matchScore(skills, o.skills), hasPortfolio: !!portfolio } };
}

// ───────── student actions ─────────
export async function applyTo(repo: OpportunityRepo, userId: string, opportunityId: string, input: { coverLetter: string | null; sharePortfolio: boolean }, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const o = await repo.findById(opportunityId);
  if (!o || o.status === 'DRAFT' || o.moderation === 'REMOVED') throw new AppError(404, 'This listing was not found.');
  if (o.status === 'CLOSED') throw new AppError(409, 'This listing is closed and no longer accepts applications.');
  if (!isAcceptingApplications(o, now)) throw new AppError(409, 'The deadline for this listing has passed.');
  const portfolio = await repo.portfolioInfo(userId);
  const sharePortfolio = input.sharePortfolio && !!portfolio; // nothing to share without a portfolio
  const existing = await repo.findApplication(opportunityId, userId);
  let rec: AppRow;
  if (existing && existing.status !== 'WITHDRAWN') throw new AppError(409, 'You have already applied to this listing.');
  if (existing) rec = await repo.updateApplication(existing.id, { status: 'SUBMITTED', coverLetter: input.coverLetter, sharePortfolio, statusUpdatedAt: now, appliedAt: now, employerNote: null });
  else {
    const r = await repo.createApplication({ opportunityId, userId, coverLetter: input.coverLetter, sharePortfolio });
    if (!r.created) throw new AppError(409, 'You have already applied to this listing.');
    rec = r.rec;
  }
  const name = await repo.userName(userId);
  await repo.notify(o.employer.userId, { type: 'APPLICATION', title: `New application: ${o.title}`, body: `${name} applied to your ${o.type === 'JOB' ? 'job' : 'internship'} listing.`, link: `/employer/listings/${o.id}/applicants` });
  return { application: { id: rec.id, status: rec.status, appliedAt: rec.appliedAt } };
}

export async function withdrawApplication(repo: OpportunityRepo, userId: string, applicationId: string, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const a = await repo.getApplication(applicationId);
  if (!a || a.userId !== userId) throw new AppError(404, 'Application not found.');
  if (!studentCanWithdraw(a.status)) throw new AppError(409, a.status === 'WITHDRAWN' ? 'This application is already withdrawn.' : 'This application was closed by the employer and cannot be withdrawn.');
  const rec = await repo.updateApplication(a.id, { status: 'WITHDRAWN', statusUpdatedAt: now });
  await repo.notify(a.opportunity.employer.userId, { type: 'APPLICATION', title: `Application withdrawn: ${a.opportunity.title}`, body: `${await repo.userName(userId)} withdrew their application.`, link: `/employer/listings/${a.opportunityId}/applicants` });
  return { application: { id: rec.id, status: rec.status } };
}

export async function myApplications(repo: OpportunityRepo, userId: string, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const rows = await repo.listApplicationsByUser(userId);
  return rows.sort((a, b) => b.appliedAt.getTime() - a.appliedAt.getTime()).map((a) => ({
    id: a.id, status: a.status, statusLabel: STATUS_LABEL[a.status], appliedAt: a.appliedAt, statusUpdatedAt: a.statusUpdatedAt, coverLetter: a.coverLetter, sharePortfolio: a.sharePortfolio,
    canWithdraw: studentCanWithdraw(a.status), opportunity: publicOpportunity(a.opportunity, now),
  }));
}

export async function setSaved(repo: OpportunityRepo, userId: string, opportunityId: string, saved: boolean) {
  const o = await repo.findById(opportunityId);
  if (!o || o.status === 'DRAFT' || (saved && o.moderation === 'REMOVED')) throw new AppError(404, 'This listing was not found.'); // a student can still un-save a removed listing
  if (saved && o.status === 'CLOSED') throw new AppError(409, 'Closed listings cannot be saved.');
  await repo.setSaved(userId, opportunityId, saved);
  return { saved };
}
export async function mySaved(repo: OpportunityRepo, userId: string, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const [rows, skills] = await Promise.all([repo.listSaved(userId), repo.studentSkills(userId)]);
  return rows.filter((o) => o.status !== 'DRAFT' && o.moderation !== 'REMOVED').map((o) => ({ ...publicOpportunity(o, now), match: matchScore(skills, o.skills), saved: true }));
}

// ───────── employer actions ─────────
async function requireEmployer(repo: OpportunityRepo, userId: string): Promise<EmployerRec> {
  const e = await repo.employerForUser(userId);
  if (!e) throw new AppError(404, 'Employer profile not found.');
  return e;
}
// Another employer's listing is reported as missing, never as forbidden, so ids cannot be probed.
async function ownListing(repo: OpportunityRepo, e: EmployerRec, id: string): Promise<OppRow> {
  const o = await repo.findById(id);
  if (!o || o.employerId !== e.id) throw new AppError(404, 'Listing not found.');
  return o;
}
const fail = (field: string, message: string) => new AppError(422, message, { [field]: [message] });

export function listingToDb(i: Partial<OpportunityInput>): Partial<NewOpp> {
  const out: Partial<NewOpp> = {};
  if (i.type !== undefined) out.type = i.type; if (i.title !== undefined) out.title = i.title; if (i.category !== undefined) out.category = i.category;
  if (i.location !== undefined) out.location = i.location; if (i.workMode !== undefined) out.workMode = i.workMode; if (i.description !== undefined) out.description = i.description;
  if (i.requirements !== undefined) out.requirements = i.requirements; if (i.skills !== undefined) out.skills = dedupeSkills(i.skills);
  if (i.salaryRange !== undefined) out.salaryRange = i.salaryRange ?? null; if (i.stipend !== undefined) out.stipend = i.stipend ?? null;
  if (i.durationWeeks !== undefined) out.durationWeeks = i.durationWeeks ?? null;
  if (i.deadline !== undefined) out.deadline = deadlineFromDate(i.deadline);
  if (i.status !== undefined) out.status = i.status;
  return out;
}

export async function createListing(repo: OpportunityRepo, userId: string, input: OpportunityInput, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const e = await requireEmployer(repo, userId);
  if (input.status === 'OPEN') {
    if (!deadlineIsFuture(input.deadline, now)) throw fail('deadline', 'The deadline must be today or later.');
    if ((await repo.countOpenByEmployer(e.id)) >= MAX_OPEN_LISTINGS) throw new AppError(409, `You can have at most ${MAX_OPEN_LISTINGS} open listings. Close one first.`);
  }
  const data = listingToDb({ ...input, durationWeeks: input.type === 'INTERNSHIP' ? input.durationWeeks : null });
  const row = await repo.create(e.id, data as NewOpp);
  return { listing: publicOpportunity(row, now) };
}

export async function updateListing(repo: OpportunityRepo, userId: string, id: string, patch: Partial<OpportunityInput>, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const e = await requireEmployer(repo, userId); const o = await ownListing(repo, e, id);
  if (patch.type && patch.type !== o.type && (await repo.applicationCountFor(id)) > 0) throw new AppError(409, 'The type cannot change once students have applied.');
  const type = patch.type ?? o.type;
  const duration = type === 'INTERNSHIP' ? (patch.durationWeeks !== undefined ? patch.durationWeeks : o.durationWeeks) : null;
  if (type === 'INTERNSHIP' && !duration) throw fail('durationWeeks', 'Internships need a duration in weeks.');
  if (patch.deadline !== undefined && o.status === 'OPEN' && !deadlineIsFuture(patch.deadline, now)) throw fail('deadline', 'The deadline must be today or later.');
  const { status: _ignored, ...rest } = patch; void _ignored; // status changes go through setListingStatus
  const row = await repo.update(id, { ...listingToDb(rest), durationWeeks: duration });
  return { listing: publicOpportunity(row, now) };
}

export async function setListingStatus(repo: OpportunityRepo, userId: string, id: string, status: OppStatus, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const e = await requireEmployer(repo, userId); const o = await ownListing(repo, e, id);
  if (o.status === status) return { listing: publicOpportunity(o, now) };
  if (status === 'OPEN') {
    if (o.moderation === 'REMOVED') throw new AppError(409, 'This listing was removed by a moderator and cannot be reopened. See the note on the listing.');
    if (deadlinePassedOn(o, now)) throw fail('deadline', 'Move the deadline forward before reopening this listing.');
    if ((await repo.countOpenByEmployer(e.id)) >= MAX_OPEN_LISTINGS) throw new AppError(409, `You can have at most ${MAX_OPEN_LISTINGS} open listings. Close one first.`);
  }
  const row = await repo.update(id, { status });
  return { listing: publicOpportunity(row, now) };
}
const deadlinePassedOn = (o: OppRow, now: Date) => !!o.deadline && o.deadline.getTime() < now.getTime();

export async function deleteListing(repo: OpportunityRepo, userId: string, id: string) {
  const e = await requireEmployer(repo, userId); await ownListing(repo, e, id);
  if ((await repo.applicationCountFor(id)) > 0) throw new AppError(409, 'This listing has applications, so it cannot be deleted. Close it instead.');
  await repo.remove(id);
  return { ok: true };
}

export async function employerListings(repo: OpportunityRepo, userId: string, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const e = await requireEmployer(repo, userId);
  const rows = await repo.listByEmployer(e.id);
  return { verified: e.verified, listings: rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).map((r) => ({ ...publicOpportunity(r, now), applicationCount: r.applicationCount, expired: r.status === 'OPEN' && r.moderation !== 'REMOVED' && !isAcceptingApplications(r, now), moderationNote: r.moderation === 'REMOVED' ? r.moderationNote : null })) };
}
export async function employerListing(repo: OpportunityRepo, userId: string, id: string, opts: Clock = {}) {
  const e = await requireEmployer(repo, userId); const o = await ownListing(repo, e, id);
  return { listing: { ...publicOpportunity(o, opts.now ?? new Date()), moderationNote: o.moderation === 'REMOVED' ? o.moderationNote : null } };
}

export async function listApplicants(repo: OpportunityRepo, userId: string, opportunityId: string, f: { status?: AppStatus; q?: string } = {}, opts: Clock = {}) {
  const e = await requireEmployer(repo, userId); const o = await ownListing(repo, e, opportunityId);
  const rows = await repo.listApplicants(opportunityId);
  const needle = f.q?.toLowerCase();
  const items = rows
    .filter((r) => (!f.status || r.status === f.status) && (!needle || `${r.applicant.fullName} ${r.applicant.headline ?? ''} ${r.applicant.skills.map((s) => s.name).join(' ')}`.toLowerCase().includes(needle)))
    .map((r) => {
      const p = r.applicant.portfolio;
      return {
        id: r.id, status: r.status, statusLabel: STATUS_LABEL[r.status], nextStatuses: employerNextStatuses(r.status), appliedAt: r.appliedAt, coverLetter: r.coverLetter, employerNote: r.employerNote,
        match: matchScore(r.applicant.skills.map((s) => s.name), o.skills),
        // A private portfolio is only reachable when this student chose to share it with this application.
        portfolioSlug: p && (p.isPublic || r.sharePortfolio) ? p.slug : null,
        candidate: { fullName: r.applicant.fullName, email: r.applicant.email, headline: r.applicant.headline, location: r.applicant.location, education: r.applicant.education, githubUrl: r.applicant.githubUrl, linkedinUrl: r.applicant.linkedinUrl, skills: r.applicant.skills },
      };
    })
    .sort((a, b) => b.appliedAt.getTime() - a.appliedAt.getTime());
  const counts: Record<string, number> = {}; for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  return { listing: publicOpportunity(o, opts.now ?? new Date()), counts, applicants: items };
}

const STATUS_NOTE: Partial<Record<AppStatus, [string, string]>> = {
  REVIEWING: ['is being reviewed', 'The employer started reviewing your application.'],
  SHORTLISTED: ['was shortlisted', 'Good news: you were shortlisted.'],
  INTERVIEW: ['moved to interview', 'The employer would like to interview you.'],
  OFFERED: ['received an offer', 'The employer made you an offer.'],
  REJECTED: ['was not selected', 'The employer decided not to move forward this time.'],
};
export async function updateApplicationStatus(repo: OpportunityRepo, userId: string, applicationId: string, input: { status: Exclude<AppStatus, 'WITHDRAWN'>; employerNote: string | null }, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const e = await requireEmployer(repo, userId);
  const a = await repo.getApplication(applicationId);
  if (!a || a.opportunity.employerId !== e.id) throw new AppError(404, 'Application not found.');
  // employerNote is an internal note: it is never sent to the student.
  if (input.status === a.status) { // same status: only the private note changes, the student is not notified again
    const rec = await repo.updateApplication(a.id, { employerNote: input.employerNote });
    return { application: { id: rec.id, status: rec.status, employerNote: rec.employerNote } };
  }
  if (!employerCanMove(a.status, input.status)) throw new AppError(409, `An application that is "${STATUS_LABEL[a.status]}" cannot be moved to "${STATUS_LABEL[input.status]}".`);
  const rec = await repo.updateApplication(a.id, { status: input.status, employerNote: input.employerNote, statusUpdatedAt: now });
  const [short, body] = STATUS_NOTE[input.status] ?? ['was updated', 'Your application status changed.'];
  await repo.notify(a.userId, { type: 'APPLICATION', title: `Your application for ${a.opportunity.title} ${short}`, body: `${a.opportunity.employer.companyName}: ${body}`, link: '/student/applications' });
  return { application: { id: rec.id, status: rec.status, employerNote: rec.employerNote } };
}
