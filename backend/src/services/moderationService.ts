// Listing moderation: students report, admins review. Removing a listing hides it from the public (like a draft), keeps its applications,
// tells the employer why, and resolves the open reports. Every action needs a stated reason, except restoring.
import { AppError } from '../lib/errors';
import type { AdminListingQuery } from '../lib/moderationSchema';

export const REPORTS_ALERT_THRESHOLD = 3;   // admins are alerted when a listing collects this many open reports
export const MAX_REPORTS_PER_DAY = 10;      // per student, so one account cannot flood the queue

export interface ModListing {
  id: string; employerId: string; employerUserId: string; title: string; type: 'JOB' | 'INTERNSHIP'; category: string; location: string; description: string;
  status: 'DRAFT' | 'OPEN' | 'CLOSED'; moderation: 'CLEAR' | 'REMOVED'; moderationNote: string | null; moderatedAt: Date | null; createdAt: Date;
  company: { name: string; verified: boolean; email: string };
}
export interface ReportRow { id: string; opportunityId: string; reporterName: string; reason: string; details: string | null; status: 'OPEN' | 'ACTIONED' | 'DISMISSED'; createdAt: Date }

export interface ModerationRepo {
  findListing(id: string): Promise<ModListing | null>;
  listListings(q: AdminListingQuery): Promise<{ rows: (ModListing & { openReports: number; applicationCount: number })[]; total: number }>;
  createReport(d: { opportunityId: string; reporterId: string; reason: string; details: string | null }): Promise<{ created: boolean }>;
  countReportsBy(reporterId: string, since: Date): Promise<number>;
  openReportCount(opportunityId: string): Promise<number>;
  listReports(opportunityId: string): Promise<ReportRow[]>;
  /** Marks every OPEN report of the listing; returns how many changed. */
  resolveOpenReports(opportunityId: string, status: 'ACTIONED' | 'DISMISSED', adminId: string, now: Date): Promise<number>;
  moderate(id: string, patch: { moderation?: 'CLEAR' | 'REMOVED'; moderationNote?: string | null; status?: 'CLOSED'; moderatedAt: Date; moderatedById: string }): Promise<void>;
  adminIds(): Promise<string[]>;
  notify(userId: string, n: { type: 'OPPORTUNITY' | 'SYSTEM'; title: string; body: string; link: string }): Promise<void>;
}
type Clock = { now?: Date };

// ───────── student: report a listing ─────────
export async function reportListing(repo: ModerationRepo, userId: string, opportunityId: string, input: { reason: string; details: string | null }, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const o = await repo.findListing(opportunityId);
  if (!o || o.status === 'DRAFT' || o.moderation === 'REMOVED') throw new AppError(404, 'This listing was not found.'); // nothing to report on something the public cannot see
  if ((await repo.countReportsBy(userId, new Date(now.getTime() - 86_400_000))) >= MAX_REPORTS_PER_DAY) throw new AppError(429, 'You have sent many reports today. Please try again tomorrow.');
  const r = await repo.createReport({ opportunityId, reporterId: userId, reason: input.reason, details: input.details });
  if (!r.created) throw new AppError(409, 'You have already reported this listing. Our team will review it.');
  if ((await repo.openReportCount(opportunityId)) === REPORTS_ALERT_THRESHOLD) {
    for (const a of await repo.adminIds()) await repo.notify(a, { type: 'SYSTEM', title: 'Listing needs review', body: `"${o.title}" by ${o.company.name} has ${REPORTS_ALERT_THRESHOLD} open reports.`, link: '/admin#jobs' });
  }
  return { ok: true }; // the reporter is told nothing about the outcome beyond this
}

// ───────── admin ─────────
export async function adminListings(repo: ModerationRepo, q: AdminListingQuery) {
  const { rows, total } = await repo.listListings(q);
  return {
    items: rows.map((r) => ({ id: r.id, title: r.title, type: r.type, category: r.category, location: r.location, status: r.status, moderation: r.moderation, moderationNote: r.moderationNote, createdAt: r.createdAt, openReports: r.openReports, applicationCount: r.applicationCount, company: r.company })),
    total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
  };
}

export async function adminListingDetail(repo: ModerationRepo, id: string) {
  const o = await repo.findListing(id);
  if (!o) throw new AppError(404, 'Listing not found.');
  const reports = await repo.listReports(id);
  return { listing: { id: o.id, title: o.title, type: o.type, category: o.category, location: o.location, description: o.description, status: o.status, moderation: o.moderation, moderationNote: o.moderationNote, moderatedAt: o.moderatedAt, createdAt: o.createdAt, company: o.company }, reports };
}

export async function moderateListing(repo: ModerationRepo, adminId: string, id: string, input: { action: 'REMOVE' | 'CLOSE' | 'RESTORE'; note?: string | null }, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const o = await repo.findListing(id);
  if (!o) throw new AppError(404, 'Listing not found.');
  const link = `/employer/listings/${o.id}/edit`;
  if (input.action === 'REMOVE') {
    if (o.moderation === 'REMOVED') throw new AppError(409, 'This listing is already removed.');
    await repo.moderate(id, { moderation: 'REMOVED', moderationNote: input.note ?? null, moderatedAt: now, moderatedById: adminId });
    await repo.resolveOpenReports(id, 'ACTIONED', adminId, now);
    await repo.notify(o.employerUserId, { type: 'OPPORTUNITY', title: `Your listing "${o.title}" was removed`, body: `A moderator removed it from public view: ${input.note}`, link });
  } else if (input.action === 'CLOSE') {
    if (o.status !== 'OPEN') throw new AppError(409, 'Only an open listing can be closed.');
    await repo.moderate(id, { status: 'CLOSED', moderatedAt: now, moderatedById: adminId });
    await repo.resolveOpenReports(id, 'ACTIONED', adminId, now);
    await repo.notify(o.employerUserId, { type: 'OPPORTUNITY', title: `Your listing "${o.title}" was closed`, body: `A moderator closed it: ${input.note}`, link });
  } else {
    if (o.moderation !== 'REMOVED') throw new AppError(409, 'This listing is not removed.');
    await repo.moderate(id, { moderation: 'CLEAR', moderationNote: null, moderatedAt: now, moderatedById: adminId });
    await repo.notify(o.employerUserId, { type: 'OPPORTUNITY', title: `Your listing "${o.title}" was restored`, body: input.note ? `A moderator restored it: ${input.note}` : 'A moderator restored it. It is visible again if it is open.', link });
  }
  return adminListingDetail(repo, id);
}

export async function dismissReports(repo: ModerationRepo, adminId: string, id: string, opts: Clock = {}) {
  const o = await repo.findListing(id);
  if (!o) throw new AppError(404, 'Listing not found.');
  const n = await repo.resolveOpenReports(id, 'DISMISSED', adminId, opts.now ?? new Date());
  return { dismissed: n };
}
