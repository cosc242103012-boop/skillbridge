// Safe refresh of lesson text in databases that were seeded before the enrichment layer existed.
// Rule: a lesson is rewritten ONLY if its stored text is still exactly the original starter text (nobody edited it).
// Anything an administrator changed is left alone and reported. Only `contentMarkdown` is ever written; progress, enrolments,
// certificates, exercises and every other table are untouched. Writes are guarded by the old text (optimistic lock).
export interface StoredLesson { id: string; title: string; contentMarkdown: string }
export interface DesiredLesson { title: string; base: string; full: string } // base = starter text without enrichment; full = with enrichment
export interface RefreshPlan {
  update: { id: string; title: string; from: string; to: string }[];
  alreadyCurrent: string[]; editedByAdmin: string[]; notInDatabase: string[]; notInContent: string[];
}
const norm = (s: string) => s.replace(/\r\n/g, '\n').trimEnd();

/** Recover the original starter text from the enriched text by removing the appended enrichment. */
export function stripEnrichment(full: string, extra: string | undefined): string {
  const e = (extra ?? '').trim(); if (!e) return full;
  const suffix = `\n\n${e}`; const f = full.trimEnd();
  if (!f.endsWith(suffix)) throw new Error('Enrichment is not the suffix of the compiled lesson; rebuild the content first (npm run content:build).');
  return f.slice(0, f.length - suffix.length);
}

export function planLessonRefresh(stored: StoredLesson[], desired: DesiredLesson[]): RefreshPlan {
  const plan: RefreshPlan = { update: [], alreadyCurrent: [], editedByAdmin: [], notInDatabase: [], notInContent: [] };
  const byTitle = new Map(stored.map((l) => [l.title, l])); const wanted = new Set(desired.map((d) => d.title));
  for (const d of desired) {
    const s = byTitle.get(d.title);
    if (!s) { plan.notInDatabase.push(d.title); continue; }
    const have = norm(s.contentMarkdown);
    if (have === norm(d.full)) plan.alreadyCurrent.push(d.title);
    else if (have === norm(d.base)) plan.update.push({ id: s.id, title: d.title, from: s.contentMarkdown, to: d.full });
    else plan.editedByAdmin.push(d.title);
  }
  for (const s of stored) if (!wanted.has(s.title)) plan.notInContent.push(s.title);
  return plan;
}
