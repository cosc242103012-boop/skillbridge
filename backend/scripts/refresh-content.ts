// Brings the lesson text of courses that already exist in the database up to the current starter content (Phase 9 enrichment).
//   npm run content:refresh              dry run: prints exactly what WOULD change (default, changes nothing)
//   npm run content:refresh -- --apply   performs the changes
// Safe by design: see src/lib/contentRefresh.ts. Only lessons whose text is still the untouched starter text are rewritten.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { planLessonRefresh, stripEnrichment, type DesiredLesson } from '../src/lib/contentRefresh';

const apply = process.argv.includes('--apply');
const root = path.resolve(__dirname, '../../content');
const prisma = new PrismaClient();

async function main() {
  let totalUpdates = 0, totalEdited = 0;
  for (const f of fs.readdirSync(path.join(root, 'courses')).filter((x) => x.endsWith('.json')).sort()) {
    const course = JSON.parse(fs.readFileSync(path.join(root, 'courses', f), 'utf8')) as { slug: string; modules: { lessons: { title: string; content: string }[] }[] };
    const ef = path.join(root, 'enrichment', `${course.slug}.json`);
    const extra: Record<string, string> = fs.existsSync(ef) ? JSON.parse(fs.readFileSync(ef, 'utf8')) : {};
    const desired: DesiredLesson[] = course.modules.flatMap((m) => m.lessons.map((l) => ({ title: l.title, full: l.content, base: stripEnrichment(l.content, extra[l.title]) })));
    const db = await prisma.course.findUnique({ where: { slug: course.slug }, select: { id: true } });
    if (!db) { console.log(`- ${course.slug}: not in the database (the seed will add it); skipped`); continue; }
    const stored = await prisma.lesson.findMany({ where: { module: { courseId: db.id } }, select: { id: true, title: true, contentMarkdown: true } });
    const plan = planLessonRefresh(stored, desired);
    console.log(`- ${course.slug}: ${plan.update.length} to update, ${plan.alreadyCurrent.length} already current, ${plan.editedByAdmin.length} edited by an admin (left alone)`);
    plan.editedByAdmin.forEach((t) => console.log(`    kept (edited): ${t}`)); totalEdited += plan.editedByAdmin.length;
    if (apply) for (const u of plan.update) {
      // The old text is part of the WHERE clause: if anyone edits the lesson between the read and this write, nothing is overwritten.
      const r = await prisma.lesson.updateMany({ where: { id: u.id, contentMarkdown: u.from }, data: { contentMarkdown: u.to } });
      if (r.count !== 1) console.log(`    skipped (changed while running): ${u.title}`); else totalUpdates++;
    } else totalUpdates += plan.update.length;
  }
  console.log(apply ? `\nDone: ${totalUpdates} lessons updated, ${totalEdited} left alone.` : `\nDRY RUN: ${totalUpdates} lessons would be updated, ${totalEdited} would be left alone. Run again with --apply to make the changes.`);
}
main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => prisma.$disconnect());
