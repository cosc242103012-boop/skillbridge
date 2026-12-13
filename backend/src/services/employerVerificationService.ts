// Employer verification: employers ask, admins decide. The badge is only ever set by an admin action, and is lost when the company name or website changes.
import { AppError } from '../lib/errors';
import { domainSignals, MAX_SUBMISSIONS_PER_30_DAYS, profileChangeResetsVerification, verificationReadiness } from '../lib/verificationRules';

export type VStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED';
export interface EmployerFacts { id: string; userId: string; companyName: string; website: string | null; description: string | null; verified: boolean; email: string; fullName: string }
export interface VerificationRow { id: string; employerId: string; status: VStatus; companyName: string; website: string | null; message: string; reviewNote: string | null; reviewedAt: Date | null; createdAt: Date }
export interface EmployerSummary { id: string; companyName: string; website: string | null; verified: boolean; email: string; fullName: string; userStatus: string; listingCount: number; hasPending: boolean; createdAt: Date }
export type ProfilePatch = { companyName?: string; website?: string | null; industry?: string | null; companySize?: string | null; location?: string | null; description?: string | null };

export interface VerificationRepo {
  employerByUser(userId: string): Promise<EmployerFacts | null>;
  employerById(id: string): Promise<EmployerFacts | null>;
  latestRequest(employerId: string): Promise<VerificationRow | null>;
  countSubmissionsSince(employerId: string, since: Date): Promise<number>;
  /** null when the employer already has a pending request (also if two requests race: the database allows only one). */
  createPending(employerId: string, d: { companyName: string; website: string | null; message: string }): Promise<VerificationRow | null>;
  listRequests(q: { status?: VStatus; q?: string; page: number; pageSize: number }): Promise<{ rows: (VerificationRow & { employer: EmployerFacts })[]; total: number }>;
  getRequest(id: string): Promise<(VerificationRow & { employer: EmployerFacts }) | null>;
  /** Moves a request out of PENDING and, when approved, sets the badge, in one step. null when it was no longer pending. */
  decide(id: string, d: { status: 'APPROVED' | 'REJECTED'; note: string | null; adminId: string; now: Date }): Promise<VerificationRow | null>;
  /** Sets or clears the badge and writes an audit row (APPROVED for a direct grant, REVOKED for a revocation). */
  setBadge(employerId: string, d: { verified: boolean; note: string; adminId: string; now: Date }): Promise<void>;
  updateProfile(employerId: string, data: ProfilePatch, resetVerified: boolean): Promise<EmployerFacts>;
  listEmployers(q: { verified?: boolean; q?: string; page: number; pageSize: number }): Promise<{ rows: EmployerSummary[]; total: number }>;
  adminIds(): Promise<string[]>;
  notify(userId: string, n: { type: 'SYSTEM'; title: string; body: string; link: string }): Promise<void>;
}
type Clock = { now?: Date };
const DAY = 86_400_000;
async function mine(repo: VerificationRepo, userId: string) { const e = await repo.employerByUser(userId); if (!e) throw new AppError(404, 'Employer profile not found.'); return e; }

// ───────── employer side ─────────
export async function getMyVerification(repo: VerificationRepo, userId: string, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const e = await mine(repo, userId); const latest = await repo.latestRequest(e.id);
  const readiness = verificationReadiness(e);
  const recent = await repo.countSubmissionsSince(e.id, new Date(now.getTime() - 30 * DAY));
  const pending = latest?.status === 'PENDING';
  const canSubmit = !e.verified && !pending && readiness.ready && recent < MAX_SUBMISSIONS_PER_30_DAYS;
  const why = e.verified ? 'Your company is verified.' : pending ? 'Your request is waiting for review.' : !readiness.ready ? `Complete your company profile first: ${readiness.missing.join(', ')}.` : recent >= MAX_SUBMISSIONS_PER_30_DAYS ? 'You have reached the limit of requests for 30 days. Please try again later.' : null;
  return {
    verified: e.verified, canSubmit, reason: why, readiness,
    request: latest && { id: latest.id, status: latest.status, message: latest.message, reviewNote: latest.reviewNote, createdAt: latest.createdAt, reviewedAt: latest.reviewedAt },
  };
}

export async function submitVerification(repo: VerificationRepo, userId: string, input: { message: string }, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const e = await mine(repo, userId);
  if (e.verified) throw new AppError(409, 'Your company is already verified.');
  const readiness = verificationReadiness(e);
  if (!readiness.ready) throw new AppError(422, `Complete your company profile first: ${readiness.missing.join(', ')}.`, { profile: [readiness.missing.join(', ')] });
  if ((await repo.latestRequest(e.id))?.status === 'PENDING') throw new AppError(409, 'You already have a request waiting for review.');
  if ((await repo.countSubmissionsSince(e.id, new Date(now.getTime() - 30 * DAY))) >= MAX_SUBMISSIONS_PER_30_DAYS) throw new AppError(429, 'You have reached the limit of verification requests for 30 days.');
  const row = await repo.createPending(e.id, { companyName: e.companyName, website: e.website, message: input.message });
  if (!row) throw new AppError(409, 'You already have a request waiting for review.');
  for (const adminId of await repo.adminIds()) await repo.notify(adminId, { type: 'SYSTEM', title: 'New employer verification request', body: `${e.companyName} asked to be verified.`, link: '/admin#employers' });
  return { request: { id: row.id, status: row.status, createdAt: row.createdAt } };
}

/** Called when an employer edits the company profile. Changing the name or website of a verified company removes the badge until it is reviewed again. */
export async function updateEmployerProfile(repo: VerificationRepo, userId: string, patch: ProfilePatch) {
  const e = await mine(repo, userId);
  const reset = e.verified && profileChangeResetsVerification(e, patch);
  const updated = await repo.updateProfile(e.id, patch, reset);
  if (reset) await repo.notify(userId, { type: 'SYSTEM', title: 'Verification removed', body: 'You changed your company name or website, so your verified badge was removed. Submit a new verification request.', link: '/employer#company' });
  return { profile: updated, verificationReset: reset };
}

// ───────── admin side ─────────
const evidence = (r: VerificationRow & { employer: EmployerFacts }) => ({
  id: r.id, status: r.status, message: r.message, reviewNote: r.reviewNote, createdAt: r.createdAt, reviewedAt: r.reviewedAt,
  submitted: { companyName: r.companyName, website: r.website },
  employer: { id: r.employer.id, companyName: r.employer.companyName, website: r.employer.website, description: r.employer.description, verified: r.employer.verified, contactName: r.employer.fullName, contactEmail: r.employer.email },
  signals: domainSignals(r.employer.email, r.website),
  profileChangedSinceSubmission: r.status === 'PENDING' && (r.employer.companyName !== r.companyName || r.employer.website !== r.website),
});

export async function adminListVerifications(repo: VerificationRepo, q: { status?: VStatus; q?: string; page: number; pageSize: number }) {
  const { rows, total } = await repo.listRequests(q);
  return { items: rows.map(evidence), total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total / q.pageSize)) };
}

export async function decideVerification(repo: VerificationRepo, adminId: string, requestId: string, input: { decision: 'APPROVE' | 'REJECT'; note: string | null }, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const r = await repo.getRequest(requestId);
  if (!r) throw new AppError(404, 'Verification request not found.');
  if (r.status !== 'PENDING') throw new AppError(409, 'This request was already decided.');
  const status = input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  const done = await repo.decide(requestId, { status, note: input.note, adminId, now });
  if (!done) throw new AppError(409, 'This request was already decided.'); // another admin acted first
  await repo.notify(r.employer.userId, status === 'APPROVED'
    ? { type: 'SYSTEM', title: 'Your company is verified', body: 'Students now see the verified badge next to your listings, and you can use candidate search.', link: '/employer' }
    : { type: 'SYSTEM', title: 'Verification request not approved', body: input.note ?? 'Your request was not approved.', link: '/employer#verification' });
  return { request: { id: done.id, status: done.status, reviewNote: done.reviewNote } };
}

export async function setEmployerBadge(repo: VerificationRepo, adminId: string, employerId: string, verified: boolean, note: string, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const e = await repo.employerById(employerId);
  if (!e) throw new AppError(404, 'Employer not found.');
  if (e.verified === verified) throw new AppError(409, verified ? 'This employer is already verified.' : 'This employer is not verified.');
  await repo.setBadge(employerId, { verified, note, adminId, now });
  await repo.notify(e.userId, verified
    ? { type: 'SYSTEM', title: 'Your company is verified', body: 'An administrator verified your company.', link: '/employer' }
    : { type: 'SYSTEM', title: 'Verification removed', body: note, link: '/employer#verification' });
  return { employer: { id: e.id, verified } };
}

export async function adminListEmployers(repo: VerificationRepo, q: { verified?: boolean; q?: string; page: number; pageSize: number }) {
  const { rows, total } = await repo.listEmployers(q);
  return { items: rows, total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total / q.pageSize)) };
}
