#!/usr/bin/env node
// npm run audit   Dependency security audit of the packages that ship to users (runtime dependencies). Needs internet access.
// Prints a count per severity. It never changes anything (no "audit fix").
import { spawnSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); let worst = 0;
for (const dir of ['backend', 'frontend']) {
  const r = spawnSync('npm audit --omit=dev --json', { cwd: path.join(root, dir), shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let j; try { j = JSON.parse(r.stdout); } catch { console.log(`${dir}: could not run the audit (no internet access?): ${(r.stderr || r.stdout || '').trim().split('\n')[0]}`); worst = Math.max(worst, 2); continue; }
  if (j.error) { console.log(`${dir}: the audit service answered with an error: ${j.error.summary ?? j.error.code}`); worst = Math.max(worst, 2); continue; }
  const v = j.metadata?.vulnerabilities ?? {}; const total = (v.critical ?? 0) + (v.high ?? 0) + (v.moderate ?? 0) + (v.low ?? 0);
  console.log(`${dir}: ${total === 0 ? 'no known vulnerabilities in runtime dependencies' : `critical ${v.critical ?? 0}, high ${v.high ?? 0}, moderate ${v.moderate ?? 0}, low ${v.low ?? 0}`}`);
  for (const [name, a] of Object.entries(j.vulnerabilities ?? {})) if (['critical', 'high'].includes(a.severity)) console.log(`   ${a.severity.toUpperCase()}: ${name}${a.fixAvailable ? ' (a fix is available)' : ''}`);
  if ((v.critical ?? 0) + (v.high ?? 0) > 0) worst = Math.max(worst, 1);
}
console.log(worst === 0 ? '\nAUDIT CLEAN (runtime dependencies).' : worst === 1 ? '\nAUDIT FOUND high or critical issues: review them.' : '\nAUDIT COULD NOT COMPLETE.');
process.exit(worst);
