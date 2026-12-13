// Admin reports built from real database rows. Each report is table-shaped (columns + rows) so the same data
// drives the on-screen table AND the CSV download, and they can never disagree.
import { AppError } from '../lib/errors';
import type { CsvColumn } from '../lib/csv';

export const REPORT_IDS = ['users', 'courses', 'opportunities', 'applications', 'assessments'] as const;
export type ReportId = (typeof REPORT_IDS)[number];
export interface Report { id: ReportId; title: string; description: string; generatedAt: string; columns: CsvColumn[]; rows: Record<string, string | number>[]; note?: string }

export interface ReportsRepo {
  userCreatedDates(since: Date): Promise<{ createdAt: Date; role: string }[]>;
  courseRows(): Promise<{ title: string; category: string; status: string; lessons: number; enrollments: number; completed: number; certificates: number }[]>;
  opportunityRows(): Promise<{ type: string; category: string; status: string; moderation: string; applications: number }[]>;
  applicationStatusCounts(): Promise<{ status: string; count: number }[]>;
  assessmentRows(): Promise<{ title: string; status: string; attempts: number; passed: number; avgScore: number | null }[]>;
}

const pct = (a: number, b: number) => (b === 0 ? 0 : Math.round((a / b) * 1000) / 10);
export const weekStart = (d: Date) => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; };
const day = (d: Date) => d.toISOString().slice(0, 10);

export function buildUsersReport(rows: { createdAt: Date; role: string }[], now: Date, weeks = 12): Report {
  const current = weekStart(now);
  const buckets: { start: Date; students: number; employers: number; admins: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) { const s = new Date(current); s.setUTCDate(s.getUTCDate() - 7 * i); buckets.push({ start: s, students: 0, employers: 0, admins: 0 }); }
  for (const r of rows) {
    const b = buckets.find((x) => r.createdAt >= x.start && r.createdAt < new Date(x.start.getTime() + 7 * 86_400_000));
    if (!b) continue;
    if (r.role === 'STUDENT') b.students++; else if (r.role === 'EMPLOYER') b.employers++; else if (r.role === 'ADMIN') b.admins++;
  }
  return {
    id: 'users', title: 'New accounts per week', description: `Sign-ups in each of the last ${weeks} weeks (weeks start on Monday, UTC).`, generatedAt: now.toISOString(),
    columns: [{ key: 'week', label: 'Week starting' }, { key: 'students', label: 'Students' }, { key: 'employers', label: 'Employers' }, { key: 'admins', label: 'Admins' }, { key: 'total', label: 'Total' }],
    rows: buckets.map((b) => ({ week: day(b.start), students: b.students, employers: b.employers, admins: b.admins, total: b.students + b.employers + b.admins })),
  };
}

export function buildCoursesReport(rows: Awaited<ReturnType<ReportsRepo['courseRows']>>, now: Date): Report {
  return {
    id: 'courses', title: 'Course performance', description: 'Enrolments, completions and certificates for every course.', generatedAt: now.toISOString(),
    columns: [{ key: 'title', label: 'Course' }, { key: 'category', label: 'Category' }, { key: 'status', label: 'Status' }, { key: 'lessons', label: 'Lessons' }, { key: 'enrollments', label: 'Enrolments' }, { key: 'completed', label: 'Completed' }, { key: 'completionRate', label: 'Completion %' }, { key: 'certificates', label: 'Certificates issued' }],
    rows: [...rows].sort((a, b) => b.enrollments - a.enrollments || a.title.localeCompare(b.title)).map((r) => ({ ...r, completionRate: pct(r.completed, r.enrollments) })),
  };
}

export function buildOpportunitiesReport(rows: Awaited<ReturnType<ReportsRepo['opportunityRows']>>, now: Date): Report {
  const map = new Map<string, { type: string; category: string; listings: number; open: number; closed: number; draft: number; removed: number; applications: number }>();
  for (const r of rows) {
    const k = `${r.type}|${r.category}`;
    const g = map.get(k) ?? { type: r.type === 'JOB' ? 'Job' : 'Internship', category: r.category, listings: 0, open: 0, closed: 0, draft: 0, removed: 0, applications: 0 };
    g.listings++; g.applications += r.applications;
    if (r.moderation === 'REMOVED') g.removed++; else if (r.status === 'OPEN') g.open++; else if (r.status === 'CLOSED') g.closed++; else g.draft++;
    map.set(k, g);
  }
  return {
    id: 'opportunities', title: 'Jobs and internships', description: 'Listings by type and category, with applications received.', generatedAt: now.toISOString(),
    columns: [{ key: 'type', label: 'Type' }, { key: 'category', label: 'Category' }, { key: 'listings', label: 'Listings' }, { key: 'open', label: 'Open' }, { key: 'closed', label: 'Closed' }, { key: 'draft', label: 'Draft' }, { key: 'removed', label: 'Removed by moderation' }, { key: 'applications', label: 'Applications' }, { key: 'perListing', label: 'Applications per listing' }],
    rows: [...map.values()].sort((a, b) => a.type.localeCompare(b.type) || a.category.localeCompare(b.category)).map((g) => ({ ...g, perListing: g.listings === 0 ? 0 : Math.round((g.applications / g.listings) * 10) / 10 })),
  };
}

export function buildApplicationsReport(rows: { status: string; count: number }[], now: Date): Report {
  const total = rows.reduce((a, r) => a + r.count, 0);
  return {
    id: 'applications', title: 'Applications by status', description: 'Where every application currently stands.', generatedAt: now.toISOString(),
    columns: [{ key: 'status', label: 'Status' }, { key: 'count', label: 'Applications' }, { key: 'share', label: 'Share %' }],
    rows: [...rows].sort((a, b) => b.count - a.count).map((r) => ({ status: r.status.charAt(0) + r.status.slice(1).toLowerCase(), count: r.count, share: pct(r.count, total) })),
  };
}

export function buildAssessmentsReport(rows: Awaited<ReturnType<ReportsRepo['assessmentRows']>>, now: Date): Report {
  return {
    id: 'assessments', title: 'Assessment results', description: 'Attempts, pass rate and average score for every assessment and quiz.', generatedAt: now.toISOString(),
    columns: [{ key: 'title', label: 'Assessment' }, { key: 'status', label: 'Status' }, { key: 'attempts', label: 'Attempts' }, { key: 'passed', label: 'Passed' }, { key: 'passRate', label: 'Pass rate %' }, { key: 'avgScore', label: 'Average score %' }],
    rows: [...rows].sort((a, b) => b.attempts - a.attempts || a.title.localeCompare(b.title)).map((r) => ({ title: r.title, status: r.status, attempts: r.attempts, passed: r.passed, passRate: pct(r.passed, r.attempts), avgScore: r.avgScore === null ? 0 : Math.round(r.avgScore * 10) / 10 })),
  };
}

export async function buildReport(repo: ReportsRepo, id: string, now: Date = new Date()): Promise<Report> {
  switch (id) {
    case 'users': return buildUsersReport(await repo.userCreatedDates(new Date(weekStart(now).getTime() - 11 * 7 * 86_400_000)), now);
    case 'courses': return buildCoursesReport(await repo.courseRows(), now);
    case 'opportunities': return buildOpportunitiesReport(await repo.opportunityRows(), now);
    case 'applications': return buildApplicationsReport(await repo.applicationStatusCounts(), now);
    case 'assessments': return buildAssessmentsReport(await repo.assessmentRows(), now);
    default: throw new AppError(404, 'Unknown report.');
  }
}
