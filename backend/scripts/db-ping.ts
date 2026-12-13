// npm run db:ping   Checks that the database in backend/.env can be reached and prints a SAFE summary (no password, no data).
// Read-only: it runs SELECT only.
import { prisma } from '../src/lib/prisma';
import { describeDb } from './dburl.mjs';

async function main() {
  console.log(`Connecting to ${describeDb(process.env.DATABASE_URL ?? '')} ...`);
  const [{ version }] = await prisma.$queryRawUnsafe<{ version: string }[]>('SELECT version() AS version');
  const [{ tables }] = await prisma.$queryRawUnsafe<{ tables: number }[]>(`SELECT count(*)::int AS tables FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`);
  let applied = 'no migration table yet (a brand-new empty database)';
  try { const r = await prisma.$queryRawUnsafe<{ n: number }[]>('SELECT count(*)::int AS n FROM "_prisma_migrations" WHERE finished_at IS NOT NULL'); applied = `${r[0].n} migration(s) applied`; } catch { /* table does not exist */ }
  console.log(`Connected. ${version.split(',')[0]}. ${tables} table(s) in the public schema; ${applied}.`);
}
main().catch((e) => { const msg = e instanceof Error ? e.message.split('\n').filter(Boolean).slice(-1)[0] : 'unknown error'; console.error(`Could not connect: ${msg.replace(/postgres(ql)?:\/\/[^@\s]*@/gi, 'postgresql://***@')}\nCheck that PostgreSQL is running and that DATABASE_URL in backend/.env is correct.`); process.exitCode = 1; }).finally(() => prisma.$disconnect());
