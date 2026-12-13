// npm run content:check-videos   (needs network). Lists every lesson video link in the starter content and, when DATABASE_URL works, in the database.
import 'dotenv/config';
import fs from 'node:fs'; import path from 'node:path';
import { checkVideoUrl } from '../src/lib/videoCheck';
async function main() {
  const urls = new Map<string, string>(); const root = path.resolve(__dirname, '../../content/courses');
  for (const f of fs.readdirSync(root).filter((x) => x.endsWith('.json'))) for (const m of JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')).modules) for (const l of m.lessons) if (l.videoUrl) urls.set(l.videoUrl, `content: ${f} / ${l.title}`);
  try { const { PrismaClient } = await import('@prisma/client'); const p = new PrismaClient(); for (const l of await p.lesson.findMany({ where: { videoUrl: { not: null } }, select: { title: true, videoUrl: true } })) urls.set(l.videoUrl!, `database / ${l.title}`); await p.$disconnect(); } catch { console.log('(database not reachable: checking starter content only)'); }
  if (!urls.size) { console.log('No lesson has a video link yet. Add one in Admin, Courses, lesson editor, then run this again.'); return; }
  let bad = 0; for (const [u, where] of urls) { const r = await checkVideoUrl(u); if (!r.ok) bad++; console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${where}\n     ${u}\n     ${r.detail}`); }
  console.log(bad ? `\n${bad} of ${urls.size} links need attention.` : `\nAll ${urls.size} links work.`); process.exit(bad ? 1 : 0);
}
main();
