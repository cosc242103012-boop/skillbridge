// Types and small pure helpers shared by the jobs, internships, portfolio and employer pages.
export type OppType = 'JOB' | 'INTERNSHIP';
export type AppStatus = 'SUBMITTED' | 'REVIEWING' | 'SHORTLISTED' | 'INTERVIEW' | 'OFFERED' | 'REJECTED' | 'WITHDRAWN';
export interface SkillMatch { percent: number; matched: string[]; missing: string[] }
export interface Opp {
  id: string; type: OppType; title: string; category: string; location: string; workMode: 'ONSITE' | 'REMOTE' | 'HYBRID'; description: string; requirements: string[];
  salaryRange: string | null; stipend: string | null; durationWeeks: number | null; deadline: string | null; status: 'DRAFT' | 'OPEN' | 'CLOSED'; skills: string[]; postedAt: string;
  acceptingApplications: boolean; company: { name: string; verified: boolean; logoUrl: string | null; website: string | null; location: string | null; industry: string | null };
  match?: SkillMatch | null; saved?: boolean;
}
export interface OppDetail extends Opp { viewer: null | { saved: boolean; application: null | { id: string; status: AppStatus; appliedAt: string }; match: SkillMatch | null; hasPortfolio: boolean } }
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number; totalPages: number }

export const STATUS_LABEL: Record<AppStatus, string> = { SUBMITTED: 'Submitted', REVIEWING: 'In review', SHORTLISTED: 'Shortlisted', INTERVIEW: 'Interview', OFFERED: 'Offer made', REJECTED: 'Not selected', WITHDRAWN: 'Withdrawn' };
export const statusTone = (s: AppStatus): 'blue' | 'green' | 'red' | 'amber' => (s === 'OFFERED' || s === 'SHORTLISTED' || s === 'INTERVIEW' ? 'green' : s === 'REJECTED' ? 'red' : s === 'WITHDRAWN' ? 'amber' : 'blue');
export const MODE_LABEL = { ONSITE: 'On-site', REMOTE: 'Remote', HYBRID: 'Hybrid' } as const;
export const typeLabel = (t: OppType) => (t === 'JOB' ? 'Job' : 'Internship');

/** Compensation line: jobs show a salary range, internships a stipend; empty when the employer gave none. */
export const pay = (o: Pick<Opp, 'type' | 'salaryRange' | 'stipend'>): string | null => (o.type === 'JOB' ? o.salaryRange : o.stipend) ?? null;

/** Whole days from `now` until the end of the deadline day; null when there is no deadline, negative once passed. */
export function daysLeft(deadline: string | null, now = new Date()): number | null {
  if (!deadline) return null;
  const end = Date.parse(`${deadline}T23:59:59.999Z`);
  if (Number.isNaN(end)) return null;
  return end < now.getTime() ? -1 : Math.ceil((end - now.getTime()) / 86_400_000); // -1 for any passed deadline (avoids ceil(-0.4) === -0)
}
export function deadlineText(deadline: string | null, now = new Date()): string {
  const d = daysLeft(deadline, now);
  if (d === null) return 'No deadline';
  if (d < 0) return 'Deadline passed';
  if (d <= 1) return 'Closes today';
  if (d <= 14) return `${d} days left`;
  return `Apply by ${new Date(`${deadline}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`;
}
export const matchTone = (p: number): 'green' | 'amber' | 'blue' => (p >= 70 ? 'green' : p >= 40 ? 'blue' : 'amber');

/** Builds a query string from only the filters that are set, so URLs stay short and shareable. */
export function toQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && String(v).trim() !== '') sp.set(k, String(v).trim());
  const s = sp.toString(); return s ? `?${s}` : '';
}
/** "react, node.js ,, React" -> ["react", "node.js"] (case-insensitive de-duplication, blanks removed). */
export function parseTags(text: string, max = 15): string[] {
  const seen = new Set<string>(); const out: string[] = [];
  for (const raw of text.split(/[,\n]/)) { const t = raw.trim().replace(/\s+/g, ' '); const k = t.toLowerCase(); if (t && !seen.has(k)) { seen.add(k); out.push(t); } }
  return out.slice(0, max);
}
/** Only http(s) links are ever rendered as hrefs. The API enforces this too; this is the second line of defence for old or imported data. */
export const safeHref = (u: string | null | undefined): string | undefined => { if (!u) return undefined; try { const p = new URL(u).protocol; return p === 'http:' || p === 'https:' ? u : undefined; } catch { return undefined; } };
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
