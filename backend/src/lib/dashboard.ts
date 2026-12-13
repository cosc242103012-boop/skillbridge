// Pure helpers for dashboard data (unit-tested without a database).
export interface ProfileLike { headline?: string | null; bio?: string | null; location?: string | null; education?: string | null; githubUrl?: string | null; linkedinUrl?: string | null }

export function profileCompleteness(p: ProfileLike | null | undefined, skillCount: number): { percent: number; missing: string[] } {
  const checks: [string, boolean][] = [
    ['headline', !!p?.headline], ['bio', !!p?.bio], ['location', !!p?.location], ['education', !!p?.education],
    ['GitHub or LinkedIn link', !!(p?.githubUrl || p?.linkedinUrl)], ['at least 3 skills', skillCount >= 3],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([, ok]) => !ok).map(([n]) => n) };
}

export const progressPercent = (done: number, total: number): number => (total <= 0 ? 0 : Math.min(100, Math.round((done / total) * 100)));
