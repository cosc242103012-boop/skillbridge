#!/usr/bin/env node
// Static cross-layer verification (no install, no database, no network needed):
//  1. every frontend API call (path + HTTP method) matches a backend route that is mounted in server.ts
//  2. every internal link / navigate() target in the frontend matches a route in App.tsx
//  3. every <a href="/api/..."> download matches a GET route
//  4. every backend route file is mounted, and every mounted router exists
//  5. the init migration still matches schema.prisma
// It reads source text only, so it proves wiring, NOT runtime behaviour.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const be = path.join(root, 'backend/src'), fe = path.join(root, 'frontend/src');
const read = (p) => fs.readFileSync(p, 'utf8');
const walk = (d, out = []) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? (f !== 'tests' && walk(p, out)) : out.push(p); } return out; };
let failures = 0; const fail = (m) => { failures++; console.log('  FAIL ' + m); }; const ok = (m) => console.log('  ok   ' + m);

// ── backend routes
const server = read(path.join(be, 'server.ts'));
const mounts = new Map(); const imports = new Map();
for (const m of server.matchAll(/import \{([^}]*)\} from '\.\/routes\/(\w+)'/g)) for (const n of m[1].split(',')) imports.set(n.trim(), m[2]);
for (const m of server.matchAll(/app\.use\('(\/api\/[\w/-]+)',\s*(?:[\w.]+,\s*)*(\w+Router)\b/g)) mounts.set(m[2], m[1]);
const routes = []; const routeFiles = fs.readdirSync(path.join(be, 'routes')).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3));
const mountedFiles = new Set([...mounts.keys()].map((r) => imports.get(r)));
for (const f of routeFiles) { if (!mountedFiles.has(f)) fail(`route file ${f}.ts is not mounted in server.ts`); }
for (const [router, base] of mounts) {
  const file = imports.get(router); if (!file) { fail(`router ${router} is mounted but not imported from ./routes`); continue; }
  const src = read(path.join(be, 'routes', file + '.ts'));
  for (const m of src.matchAll(new RegExp(`\\b${router}\\.(get|post|put|patch|delete)\\(\\s*'([^']*)'`, 'g'))) routes.push({ method: m[1].toUpperCase(), path: base + (m[2] === '/' ? '' : m[2]), file });
}
// showcaseRouter is exported from portfolio.ts and mounted separately
const toRx = (p) => new RegExp('^' + p.replace(/:[^/]+/g, '[^/]+') + '/?$');
const rx = routes.map((r) => ({ ...r, rx: toRx(r.path) }));
console.log(`Backend: ${routes.length} routes across ${mounts.size} mounted routers`);

// ── frontend API calls
const feFiles = walk(fe).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
const calls = [];
for (const f of feFiles) {
  const s = read(f);
  for (const m of s.matchAll(/\b(api|useFetch)\s*(?:<[^()]*?>)?\(\s*([`'"])(\/[^`'"]*)\2/g)) {
    let i = m.index + m[0].length, depth = 1, j = i; while (j < s.length && depth > 0) { if (s[j] === '(') depth++; else if (s[j] === ')') depth--; j++; }
    const rest = s.slice(i, j);
    const methods = m[1] === 'useFetch' ? ['GET'] : [...new Set([...rest.matchAll(/'(GET|POST|PUT|PATCH|DELETE)'/g)].map((x) => x[1]))];
    // ${...} directly after a slash is a path parameter; anywhere else it is a query string being built, so the path ends there
    let raw = m[3]; const k = raw.indexOf('${');
    const norm = raw.replace(/\/\$\{[^}]*\}?/g, '/X').split('${')[0];
    calls.push({ methods: methods.length ? methods : ['GET'], path: '/api' + norm.split('?')[0].replace(/\/$/, (x) => (k >= 0 && raw[k - 1] === '/' ? '' : x)), file: path.relative(fe, f) });
  }
  for (const m of s.matchAll(/href=\{?[`'"](\/api\/[^`'"]*)[`'"]/g)) calls.push({ methods: ['GET'], path: m[1].replace(/\$\{[^}]*\}/g, 'X').split('?')[0], file: path.relative(fe, f), anchor: true });
}
const seen = new Set(); let matched = 0;
for (const c of calls) { const key = `${c.methods.join('|')} ${c.path}`; if (seen.has(key)) continue; seen.add(key); const hit = c.methods.every((mth) => rx.some((r) => r.method === mth && r.rx.test(c.path))); if (hit) matched++; else fail(`${c.file}: ${key} has no matching backend route for every method`); }
console.log(`Frontend: ${seen.size} distinct API calls, ${matched} matched`);
if (matched === seen.size) ok('every frontend API call (path and method) has a backend route');


// ── the end-to-end API script only calls routes that exist
{
  const e2e = read(path.join(root, 'scripts/e2e-api.mjs')); const found = [];
  for (const m of e2e.matchAll(/\b(get|post|patch)\(\s*([`'])(\/api\/[^`']*)\2/g)) found.push([m[1].toUpperCase(), m[3]]);
  for (const m of e2e.matchAll(/\['[^']+',\s*'(\/api\/[^']+)'\]/g)) found.push(['GET', m[1]]);
  for (const m of e2e.matchAll(/for \(const u of \[([^\]]+)\]\)/g)) for (const x of m[1].matchAll(/'(\/api\/[^']+)'/g)) found.push(['GET', x[1]]);
  const seenE = new Set(); let missing = 0;
  for (const [meth, p] of found) { const norm = p.replace(/\$\{[^}]*\}/g, 'X').split('?')[0]; const k = meth + ' ' + norm; if (seenE.has(k)) continue; seenE.add(k); if (!rx.some((r) => r.method === meth && r.rx.test(norm))) { missing++; fail('scripts/e2e-api.mjs calls a route that does not exist: ' + k); } }
  console.log(`E2E script: ${seenE.size} distinct endpoints checked`); if (!missing) ok('every endpoint used by scripts/e2e-api.mjs exists with the right method');
}


// ── no npm script may destroy the database
{
  for (const f of ['package.json', 'backend/package.json', 'frontend/package.json']) {
    const scripts = JSON.parse(read(path.join(root, f))).scripts ?? {};
    const bad = Object.entries(scripts).filter(([, v]) => /migrate\s+reset|db\s+push\s+--force-reset|drop\s+(database|schema|table)/i.test(String(v)));
    if (bad.length) bad.forEach(([k]) => fail(`${f}: script "${k}" can delete data`)); else ok(`${f}: no script can reset or drop the database`);
  }
}

// ── internal links vs App routes
const app = read(path.join(fe, 'App.tsx'));
const appRoutes = [...app.matchAll(/path="(\/[^"]*)"/g)].map((m) => m[1]);
const rxApp = [...appRoutes.map(toRx), /^\/learn\/[^/]+(\/lesson\/[^/]+|\/quiz\/[^/]+|\/projects)?\/?$/];
let linkCount = 0; const badLinks = new Set();
for (const f of feFiles) for (const m of read(f).matchAll(/(?:\bto|\bhref|navigate\()\s*=?\s*\{?\s*(?:\(|)\s*([`'"])(\/[^`'"]*)\1/g)) {
  const p = m[2].replace(/\$\{[^}]*\}/g, 'X').split('?')[0].split('#')[0]; if (p.startsWith('/api') || /\.(pdf|png|svg|webp|jpg)$/.test(p) || p === '') continue; linkCount++;
  if (!rxApp.some((r) => r.test(p))) badLinks.add(`${path.relative(fe, f)} -> ${p}`);
}
badLinks.forEach((b) => fail('unresolved link ' + b));
console.log(`Frontend: ${appRoutes.length} routes, ${linkCount} internal links checked`);
if (!badLinks.size) ok('every internal link resolves to a route');

// ── migration
const r = spawnSync(process.execPath, [path.join(root, 'backend/scripts/dbtools.mjs'), 'check'], { encoding: 'utf8' });
(r.status === 0 ? ok : fail)(r.stdout.trim() || r.stderr.trim());
console.log(failures ? `\nWIRING CHECK FAILED (${failures})` : '\nWIRING CHECK PASSED');
process.exit(failures ? 1 : 0);
