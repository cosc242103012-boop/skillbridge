// npm run db:snapshot -- save     records the row count of every table (counts only, no data) to backend/.snapshot-before.json
// npm run db:snapshot -- compare  checks the CURRENT counts against that file and fails if any table lost rows or disappeared
// Read-only: it only runs SELECT count(*). It never writes to the database.
import fs from 'node:fs'; import path from 'node:path';
import { prisma } from '../src/lib/prisma';
import { compareSnapshots, describeComparison, type Counts, type Snapshot } from '../src/lib/dataSnapshot';

const file = path.resolve(__dirname, '../.snapshot-before.json');
async function current(): Promise<Snapshot> {
  const tables = await prisma.$queryRawUnsafe<{ table_name: string }[]>(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations' ORDER BY table_name`);
  const counts: Counts = {};
  for (const t of tables) { const name = t.table_name.replace(/"/g, '""'); const r = await prisma.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM "${name}"`); counts[t.table_name] = r[0].n; }
  return { takenAt: new Date().toISOString(), counts };
}
async function main() {
  const mode = process.argv[2];
  if (mode === 'save') {
    const snap = await current(); fs.writeFileSync(file, JSON.stringify(snap, null, 2));
    const total = Object.values(snap.counts).reduce((a, b) => a + b, 0);
    console.log(`Saved row counts for ${Object.keys(snap.counts).length} tables (${total} rows in total, the existing data to be protected).`);
  } else if (mode === 'compare') {
    if (!fs.existsSync(file)) { console.log('SKIP: no snapshot was saved earlier in this run (nothing to compare).'); return; }
    const before = JSON.parse(fs.readFileSync(file, 'utf8')) as Snapshot; const res = compareSnapshots(before, await current());
    console.log(describeComparison(res)); if (!res.ok) process.exitCode = 1;
  } else { console.log('usage: db-snapshot save | compare'); process.exitCode = 2; }
}
main().catch((e) => { console.error('Could not read the database:', e instanceof Error ? e.message.split('\n')[0] : 'unknown error'); process.exitCode = 1; }).finally(() => prisma.$disconnect());
