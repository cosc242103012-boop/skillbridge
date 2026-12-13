// Enrichment layer: extra teaching material (deeper explanation, common mistakes, self-check questions) stored in
// content/enrichment/<course-slug>.json as { "<exact lesson title>": "<markdown>" } and appended to the lesson at BUILD time.
// The authoring files are never modified, builds are idempotent, and a title that matches no lesson is an error (no silent loss).
export type Enrichment = Record<string, string>;
interface LessonLike { title: string; content: string }
interface CourseLike<L extends LessonLike> { slug: string; modules: { title: string; lessons: L[] }[] }

export function applyEnrichment<L extends LessonLike, C extends CourseLike<L>>(course: C, extra: Enrichment): { course: C; applied: number } {
  const titles = new Set(course.modules.flatMap((m) => m.lessons.map((l) => l.title)));
  const unknown = Object.keys(extra).filter((t) => !titles.has(t));
  if (unknown.length) throw new Error(`Enrichment for "${course.slug}" names lessons that do not exist: ${unknown.join('; ')}`);
  let applied = 0;
  const modules = course.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => {
    const add = extra[l.title]?.trim();
    if (!add) return l;
    applied++;
    return { ...l, content: `${l.content.trimEnd()}\n\n${add}` };
  }) }));
  return { course: { ...course, modules }, applied };
}

/** How much teaching text a course has, for the content-depth report. */
export function contentStats(course: { modules: { lessons: { content: string; codeExamples?: unknown[]; exercises?: unknown[] }[] }[] }) {
  const lessons = course.modules.flatMap((m) => m.lessons);
  const words = lessons.map((l) => l.content.split(/\s+/).filter(Boolean).length).sort((a, b) => a - b);
  return { lessons: lessons.length, totalWords: words.reduce((a, b) => a + b, 0), medianWords: words[Math.floor(words.length / 2)] ?? 0, minWords: words[0] ?? 0, codeExamples: lessons.reduce((n, l) => n + (l.codeExamples?.length ?? 0), 0), exercises: lessons.reduce((n, l) => n + (l.exercises?.length ?? 0), 0) };
}
