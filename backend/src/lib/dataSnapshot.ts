// Row-count snapshots used to PROVE that a migration or seed did not delete anything. Pure functions: no database access here.
export type Counts = Record<string, number>;
export interface Snapshot { takenAt: string; counts: Counts }
export interface Comparison { ok: boolean; lost: { table: string; before: number; after: number }[]; missing: string[]; grew: { table: string; before: number; after: number }[]; unchanged: number; ignored: string[] }

// Tables that legitimately shrink while the app runs (expired sessions and one-time tokens are cleaned up), so they are reported but never fail the check.
export const EPHEMERAL = /session|token|attempt|ratelimit/i;

export function compareSnapshots(before: Snapshot, after: Snapshot, ephemeral: RegExp = EPHEMERAL): Comparison {
  const lost: Comparison['lost'] = []; const missing: string[] = []; const grew: Comparison['grew'] = []; const ignored: string[] = []; let unchanged = 0;
  for (const [table, b] of Object.entries(before.counts)) {
    const a = after.counts[table];
    if (a === undefined) { if (!ephemeral.test(table)) missing.push(table); else ignored.push(table); continue; }
    if (a < b) { if (ephemeral.test(table)) ignored.push(table); else lost.push({ table, before: b, after: a }); }
    else if (a > b) grew.push({ table, before: b, after: a });
    else unchanged++;
  }
  return { ok: lost.length === 0 && missing.length === 0, lost, missing, grew, unchanged, ignored };
}

export function describeComparison(c: Comparison): string {
  const lines: string[] = [];
  if (c.ok) lines.push('PASS: no table lost a row and no table disappeared. Your existing data is intact.');
  else lines.push('FAIL: existing data was lost. Do not continue; restore from a backup.');
  for (const l of c.lost) lines.push(`  LOST ROWS in ${l.table}: ${l.before} -> ${l.after}`);
  for (const m of c.missing) lines.push(`  TABLE MISSING: ${m}`);
  if (c.grew.length) lines.push(`  Tables that gained rows (expected for new courses and assessments): ${c.grew.map((g) => `${g.table} ${g.before}->${g.after}`).join(', ')}`);
  lines.push(`  Unchanged tables: ${c.unchanged}${c.ignored.length ? `; session-like tables not counted: ${c.ignored.join(', ')}` : ''}`);
  return lines.join('\n');
}
