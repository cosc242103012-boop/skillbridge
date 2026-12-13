// Compiles content/authoring/*.course.md into validated JSON in content/courses/*.json.
// Run from /backend:  npm run content:build
import fs from 'node:fs';
import path from 'node:path';
import { parseCourseText } from '../src/lib/courseText';
import { courseContentSchema } from '../src/lib/courseSchema';
import { applyEnrichment } from '../src/lib/courseEnrichment';
import { parseAssessmentText } from '../src/lib/assessmentText';
import { assessmentContentSchema } from '../src/lib/assessmentSchema';

const root = path.resolve(__dirname, '../../content');
const src = path.join(root, 'authoring'), out = path.join(root, 'courses'), enrichDir = path.join(root, 'enrichment');
fs.mkdirSync(out, { recursive: true });
let failed = 0;
for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.course.md')).sort()) {
  try {
    const raw = parseCourseText(fs.readFileSync(path.join(src, f), 'utf8'), f) as Parameters<typeof applyEnrichment>[0];
    const ef = path.join(enrichDir, `${raw.slug}.json`);
    let enriched = 0, input = raw;
    if (fs.existsSync(ef)) { const r = applyEnrichment(raw, JSON.parse(fs.readFileSync(ef, 'utf8'))); input = r.course; enriched = r.applied; }
    const parsed = courseContentSchema.safeParse(input);
    if (!parsed.success) throw new Error(parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  '));
    fs.writeFileSync(path.join(out, `${parsed.data.slug}.json`), JSON.stringify(parsed.data, null, 2) + '\n');
    const lessons = parsed.data.modules.reduce((n, m) => n + m.lessons.length, 0);
    console.log(`ok  ${parsed.data.slug}: ${parsed.data.modules.length} stages, ${lessons} lessons${enriched ? `, ${enriched} enriched` : ''}`);
  } catch (e) { failed++; console.error(`FAIL ${f}\n  ${(e as Error).message}`); }
}

// Skill assessments: content/assessments/*.assessment.md -> content/assessment-data/*.json
const aSrc = path.join(root, 'assessments'), aOut = path.join(root, 'assessment-data');
if (fs.existsSync(aSrc)) {
  fs.mkdirSync(aOut, { recursive: true });
  for (const f of fs.readdirSync(aSrc).filter((x) => x.endsWith('.assessment.md')).sort()) {
    try {
      const parsed = assessmentContentSchema.safeParse(parseAssessmentText(fs.readFileSync(path.join(aSrc, f), 'utf8'), f));
      if (!parsed.success) throw new Error(parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  '));
      fs.writeFileSync(path.join(aOut, `${parsed.data.slug}.json`), JSON.stringify(parsed.data, null, 2) + '\n');
      const kinds = parsed.data.questions.reduce<Record<string, number>>((n, q) => ({ ...n, [q.kind]: (n[q.kind] ?? 0) + 1 }), {});
      console.log(`ok  assessment ${parsed.data.slug}: ${parsed.data.questions.length} questions ${JSON.stringify(kinds)}`);
    } catch (e) { failed++; console.error(`FAIL ${f}\n  ${(e as Error).message}`); }
  }
}
process.exit(failed ? 1 : 0);
