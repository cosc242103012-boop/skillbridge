// Employer candidate search. Consent first: only students who switched "discoverable" on appear, only verified employers can search,
// emails are never shown, and employers reach students through invitations (capped, with a cooldown) that the student can dismiss.
import { AppError } from '../lib/errors';
import { INVITE_COOLDOWN_DAYS, MAX_INVITES_PER_DAY, type CandidateQuery } from '../lib/candidateSchema';
import { matchScore } from '../lib/opportunityRules';

export const MATCH_WINDOW = 200;
export interface EmployerRec { id: string; userId: string; companyName: string; verified: boolean }
export interface CandSkill { name: string; level: number; source: string }
export interface CandidateRow { userId: string; fullName: string; headline: string | null; location: string | null; education: string | null; openToWork: boolean; skills: CandSkill[]; portfolioSlug: string | null; certificateCount: number; updatedAt: Date }
export interface CandidateDetail extends CandidateRow { bio: string | null; githubUrl: string | null; linkedinUrl: string | null; certificates: { certificateNo: string; courseTitle: string; issuedAt: Date }[] }
export interface InviteRow { id: string; employerId: string; studentUserId: string; opportunityId: string | null; listingTitle: string | null; message: string; status: 'SENT' | 'SEEN' | 'DISMISSED'; createdAt: Date }

export interface CandidateRepo {
  employerForUser(userId: string): Promise<EmployerRec | null>;
  /** Only discoverable, active students. `portfolioSlug` is set only for public portfolios. */
  search(q: CandidateQuery, page: { skip: number; take: number }): Promise<{ rows: CandidateRow[]; total: number }>;
  getCandidate(userId: string): Promise<CandidateDetail | null>;
  ownListing(employerId: string, listingId: string): Promise<{ id: string; title: string; skills: string[]; status: 'DRAFT' | 'OPEN' | 'CLOSED' } | null>;
  savedIds(employerId: string, userIds: string[]): Promise<Set<string>>;
  setSaved(employerId: string, userId: string, saved: boolean, note: string | null): Promise<void>;
  listSaved(employerId: string): Promise<(CandidateRow & { note: string | null; savedAt: Date })[]>;
  hasInviteSince(employerId: string, studentUserId: string, since: Date): Promise<boolean>;
  countInvitesSince(employerId: string, since: Date): Promise<number>;
  createInvite(d: { employerId: string; studentUserId: string; opportunityId: string | null; listingTitle: string | null; message: string }): Promise<InviteRow>;
  listInvitesFor(studentUserId: string): Promise<(InviteRow & { companyName: string; companyVerified: boolean })[]>;
  getInvite(id: string): Promise<InviteRow | null>;
  setInviteStatus(id: string, status: 'SEEN' | 'DISMISSED'): Promise<void>;
  notify(userId: string, n: { type: 'OPPORTUNITY'; title: string; body: string; link: string }): Promise<void>;
}
type Clock = { now?: Date };

async function verifiedEmployer(repo: CandidateRepo, userId: string): Promise<EmployerRec> {
  const e = await repo.employerForUser(userId);
  if (!e) throw new AppError(404, 'Employer profile not found.');
  if (!e.verified) throw new AppError(403, 'Candidate search is available to verified employers. Request verification from your dashboard first.');
  return e;
}
const shape = (c: CandidateRow, required: string[], saved: boolean) => ({
  userId: c.userId, fullName: c.fullName, headline: c.headline, location: c.location, education: c.education, openToWork: c.openToWork,
  skills: c.skills.map((s) => ({ name: s.name, level: s.level, verified: s.source === 'assessment' })), portfolioSlug: c.portfolioSlug, certificateCount: c.certificateCount,
  match: matchScore(c.skills.map((s) => s.name), required), saved, // never an email address or any other contact detail
});

export async function searchCandidates(repo: CandidateRepo, employerUserId: string, q: CandidateQuery) {
  const e = await verifiedEmployer(repo, employerUserId);
  let required = q.skills; let listing: { id: string; title: string } | null = null;
  if (q.listingId) {
    const l = await repo.ownListing(e.id, q.listingId);
    if (!l) throw new AppError(404, 'Listing not found.');
    listing = { id: l.id, title: l.title }; required = l.skills;
  }
  const byMatch = q.sort === 'relevance' && !!listing && required.length > 0; // ranking against a listing needs a window, plain searches page in the database
  const { rows, total } = byMatch ? await repo.search(q, { skip: 0, take: MATCH_WINDOW }) : await repo.search(q, { skip: (q.page - 1) * q.pageSize, take: q.pageSize });
  let shaped = rows.map((r) => ({ row: r, match: matchScore(r.skills.map((s) => s.name), required) }));
  if (byMatch) { shaped.sort((a, b) => (b.match?.percent ?? -1) - (a.match?.percent ?? -1) || b.row.updatedAt.getTime() - a.row.updatedAt.getTime()); shaped = shaped.slice((q.page - 1) * q.pageSize, q.page * q.pageSize); }
  const saved = await repo.savedIds(e.id, shaped.map((s) => s.row.userId));
  return { items: shaped.map((s) => shape(s.row, required, saved.has(s.row.userId))), total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total / q.pageSize)), matchingAgainst: listing, matchSortCapped: byMatch && total > MATCH_WINDOW };
}

export async function candidateProfile(repo: CandidateRepo, employerUserId: string, studentUserId: string, opts: Clock = {}) {
  const e = await verifiedEmployer(repo, employerUserId);
  const c = await repo.getCandidate(studentUserId);
  if (!c) throw new AppError(404, 'This candidate is not available.'); // not discoverable, suspended or missing: all look the same
  const saved = await repo.savedIds(e.id, [studentUserId]);
  const now = opts.now ?? new Date();
  const invited = await repo.hasInviteSince(e.id, studentUserId, new Date(now.getTime() - INVITE_COOLDOWN_DAYS * 86_400_000));
  return { candidate: { ...shape(c, [], saved.has(studentUserId)), bio: c.bio, githubUrl: c.githubUrl, linkedinUrl: c.linkedinUrl, certificates: c.certificates }, canInvite: !invited, invitedRecently: invited };
}

export async function saveCandidate(repo: CandidateRepo, employerUserId: string, studentUserId: string, saved: boolean, note: string | null = null) {
  const e = await verifiedEmployer(repo, employerUserId);
  if (saved && !(await repo.getCandidate(studentUserId))) throw new AppError(404, 'This candidate is not available.');
  await repo.setSaved(e.id, studentUserId, saved, note);
  return { saved };
}
export async function savedCandidates(repo: CandidateRepo, employerUserId: string) {
  const e = await verifiedEmployer(repo, employerUserId);
  return { items: (await repo.listSaved(e.id)).map((c) => ({ ...shape(c, [], true), note: c.note, savedAt: c.savedAt })) }; // students who stopped being discoverable drop out of the list
}

export async function inviteCandidate(repo: CandidateRepo, employerUserId: string, studentUserId: string, input: { message: string; listingId?: string }, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const e = await verifiedEmployer(repo, employerUserId);
  const c = await repo.getCandidate(studentUserId);
  if (!c) throw new AppError(404, 'This candidate is not available.');
  let listing: { id: string; title: string } | null = null;
  if (input.listingId) {
    const l = await repo.ownListing(e.id, input.listingId);
    if (!l) throw new AppError(404, 'Listing not found.');
    if (l.status !== 'OPEN') throw new AppError(409, 'Choose one of your open listings, or send the invitation without one.');
    listing = { id: l.id, title: l.title };
  }
  if (await repo.hasInviteSince(e.id, studentUserId, new Date(now.getTime() - INVITE_COOLDOWN_DAYS * 86_400_000))) throw new AppError(409, `You already contacted this student in the last ${INVITE_COOLDOWN_DAYS} days.`);
  if ((await repo.countInvitesSince(e.id, new Date(now.getTime() - 86_400_000))) >= MAX_INVITES_PER_DAY) throw new AppError(429, `You can send at most ${MAX_INVITES_PER_DAY} invitations a day.`);
  const inv = await repo.createInvite({ employerId: e.id, studentUserId, opportunityId: listing?.id ?? null, listingTitle: listing?.title ?? null, message: input.message });
  const excerpt = input.message.length > 140 ? `${input.message.slice(0, 139).trimEnd()}…` : input.message;
  await repo.notify(studentUserId, { type: 'OPPORTUNITY', title: `${e.companyName} would like to talk to you`, body: listing ? `About "${listing.title}": ${excerpt}` : excerpt, link: '/student/applications?tab=invitations' });
  return { invitation: { id: inv.id, createdAt: inv.createdAt } };
}

// ───────── student side ─────────
export async function myInvitations(repo: CandidateRepo, userId: string) {
  const rows = await repo.listInvitesFor(userId);
  return rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).map((r) => ({
    id: r.id, message: r.message, status: r.status, createdAt: r.createdAt, listingId: r.opportunityId, listingTitle: r.listingTitle, company: { name: r.companyName, verified: r.companyVerified },
  }));
}
export async function setInvitationStatus(repo: CandidateRepo, userId: string, inviteId: string, status: 'SEEN' | 'DISMISSED') {
  const inv = await repo.getInvite(inviteId);
  if (!inv || inv.studentUserId !== userId) throw new AppError(404, 'Invitation not found.');
  await repo.setInviteStatus(inviteId, status);
  return { id: inviteId, status };
}
