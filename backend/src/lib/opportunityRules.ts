// Pure rules for listings and applications (no database): deadlines, skill matching, status transitions.
export type AppStatus = 'SUBMITTED' | 'REVIEWING' | 'SHORTLISTED' | 'INTERVIEW' | 'OFFERED' | 'REJECTED' | 'WITHDRAWN';

export const normalizeSkill = (s: string): string => s.trim().replace(/\s+/g, ' ');
/** Case-insensitive de-duplication that keeps the first spelling. */
export function dedupeSkills(list: string[]): string[] {
  const seen = new Set<string>(); const out: string[] = [];
  for (const raw of list) { const s = normalizeSkill(raw); const k = s.toLowerCase(); if (s && !seen.has(k)) { seen.add(k); out.push(s); } }
  return out;
}

/** A deadline of "2026-12-31" means the whole of that day (UTC), so a listing is not closed in the morning of its last day. */
export const deadlineFromDate = (d: string | null | undefined): Date | null => (d ? new Date(`${d}T23:59:59.999Z`) : null);
export const deadlineToDate = (d: Date | null | undefined): string | null => (d ? d.toISOString().slice(0, 10) : null);
export const deadlinePassed = (deadline: Date | null, now: Date): boolean => !!deadline && deadline.getTime() < now.getTime();
export const isAcceptingApplications = (o: { status: string; deadline: Date | null; moderation?: string }, now: Date): boolean => o.status === 'OPEN' && o.moderation !== 'REMOVED' && !deadlinePassed(o.deadline, now);
/** Rejects deadlines already in the past when a listing is created or published. */
export const deadlineIsFuture = (d: string | null | undefined, now: Date): boolean => !d || !deadlinePassed(deadlineFromDate(d), now);

export interface SkillMatch { percent: number; matched: string[]; missing: string[] }
/** Share of a listing's required skills the student lists. Null when the listing names no skills. Level is not used: self-rated levels are not comparable. */
export function matchScore(studentSkills: string[], required: string[]): SkillMatch | null {
  const req = dedupeSkills(required); if (req.length === 0) return null;
  const have = new Set(studentSkills.map((s) => normalizeSkill(s).toLowerCase()));
  const matched = req.filter((s) => have.has(s.toLowerCase())); const missing = req.filter((s) => !have.has(s.toLowerCase()));
  return { percent: Math.round((matched.length / req.length) * 100), matched, missing };
}

// Employers move an application forward; OFFERED and WITHDRAWN are final. A rejection can be reopened so a mis-click is recoverable.
const EMPLOYER_FLOW: Record<AppStatus, AppStatus[]> = {
  SUBMITTED: ['REVIEWING', 'SHORTLISTED', 'REJECTED'],
  REVIEWING: ['SHORTLISTED', 'INTERVIEW', 'REJECTED'],
  SHORTLISTED: ['REVIEWING', 'INTERVIEW', 'REJECTED'],
  INTERVIEW: ['SHORTLISTED', 'OFFERED', 'REJECTED'],
  OFFERED: [], REJECTED: ['REVIEWING'], WITHDRAWN: [],
};
export const employerCanMove = (from: AppStatus, to: AppStatus): boolean => EMPLOYER_FLOW[from].includes(to);
export const employerNextStatuses = (from: AppStatus): AppStatus[] => EMPLOYER_FLOW[from];
/** A student can withdraw until the application is rejected or already withdrawn (declining an offer counts as withdrawing). */
export const studentCanWithdraw = (s: AppStatus): boolean => s !== 'REJECTED' && s !== 'WITHDRAWN';

export const STATUS_LABEL: Record<AppStatus, string> = { SUBMITTED: 'Submitted', REVIEWING: 'In review', SHORTLISTED: 'Shortlisted', INTERVIEW: 'Interview', OFFERED: 'Offer made', REJECTED: 'Not selected', WITHDRAWN: 'Withdrawn' };
