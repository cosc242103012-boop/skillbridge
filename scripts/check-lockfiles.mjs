#!/usr/bin/env node
// npm run check:lockfiles   A lockfile must exist and agree with package.json, so everybody installs exactly the same versions.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

export function checkLockfile(pkg, lock) {
  const problems = [];
  if (!lock) return ['package-lock.json is missing. Create it with: npm run lock:create'];
  if (!(lock.lockfileVersion >= 2)) problems.push(`lockfileVersion ${lock.lockfileVersion} is too old (expected 2 or 3)`);
  const root = lock.packages?.[''] ?? {};
  for (const kind of ['dependencies', 'devDependencies']) {
    const declared = pkg[kind] ?? {}, locked = root[kind] ?? {};
    for (const [name, range] of Object.entries(declared)) {
      if (!(name in locked)) problems.push(`${kind}: "${name}" is in package.json but not in the lockfile`);
      else if (locked[name] !== range) problems.push(`${kind}: "${name}" is "${range}" in package.json but "${locked[name]}" in the lockfile`);
      else if (!lock.packages?.[`node_modules/${name}`]) problems.push(`"${name}" has no resolved entry in the lockfile`);
    }
    for (const name of Object.keys(locked)) if (!(name in declared)) problems.push(`${kind}: "${name}" is in the lockfile but no longer in package.json`);
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); let bad = 0;
  for (const dir of ['.', 'backend', 'frontend']) {
    const pj = path.join(root, dir, 'package.json'), lj = path.join(root, dir, 'package-lock.json');
    const probs = checkLockfile(JSON.parse(fs.readFileSync(pj, 'utf8')), fs.existsSync(lj) ? JSON.parse(fs.readFileSync(lj, 'utf8')) : null);
    console.log(`${probs.length ? 'FAIL' : 'ok  '} ${dir === '.' ? 'root' : dir}: ${probs.length ? '' : 'package-lock.json matches package.json'}`); for (const x of probs) console.log(`      ${x}`); bad += probs.length;
  }
  process.exit(bad ? 1 : 0);
}
