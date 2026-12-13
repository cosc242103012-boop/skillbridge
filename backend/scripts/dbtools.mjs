#!/usr/bin/env node
// Database tooling that works WITHOUT Prisma or PostgreSQL installed.
//
//   node scripts/dbtools.mjs generate   write prisma/migrations/<ts>_init/migration.sql from prisma/schema.prisma
//   node scripts/dbtools.mjs check      fail if the committed init migration no longer matches the schema
//   node scripts/dbtools.mjs smoke      build the same structure in an in-memory SQLite database and exercise it
//
// IMPORTANT HONESTY NOTE: the PostgreSQL SQL is produced by this script following Prisma's naming and type
// conventions. It has been checked structurally (and the SQLite smoke test really executes), but it has NOT been
// applied to PostgreSQL by Prisma. Prove it on your machine with `npm run db:verify` (prisma migrate diff).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.resolve(here, '..');
const schemaPath = path.join(backend, 'prisma', 'schema.prisma');
const migrationsDir = path.join(backend, 'prisma', 'migrations');
export const INIT_NAME = '20261201120000_init';

// ───────────── schema parser (only the syntax this project uses; anything else throws) ─────────────
function scanAttrs(rest) {
  const out = [];
  let i = 0;
  while (i < rest.length) {
    if (rest[i] !== '@') { i++; continue; }
    let j = i + 1; if (rest[j] === '@') j++;
    const start = j;
    while (j < rest.length && /[\w.]/.test(rest[j])) j++;
    const name = rest.slice(start, j); let args = null;
    if (rest[j] === '(') {
      let depth = 0, k = j;
      for (; k < rest.length; k++) { if (rest[k] === '(') depth++; else if (rest[k] === ')') { depth--; if (depth === 0) break; } }
      args = rest.slice(j + 1, k); j = k + 1;
    }
    out.push({ name, args }); i = j;
  }
  return out;
}
const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
const bracket = (args, key) => { const m = new RegExp(key + '\\s*:\\s*\\[([^\\]]*)\\]').exec(args); return m ? list(m[1]) : null; };

export function parseSchema(src) {
  const clean = src.replace(/\/\/.*$/gm, '');
  const enums = {}, models = [];
  for (const m of clean.matchAll(/^enum\s+(\w+)\s*\{([^}]*)\}/gm)) enums[m[1]] = m[2].trim().split(/\s+/).filter(Boolean);
  const names = new Set([...clean.matchAll(/^model\s+(\w+)\s*\{/gm)].map((m) => m[1]));
  for (const m of clean.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
    const model = { name: m[1], fields: [], uniques: [], indexes: [], pk: null };
    for (const raw of m[2].split('\n')) {
      const line = raw.trim(); if (!line) continue;
      if (line.startsWith('@@')) {
        const a = scanAttrs(line)[0];
        if (/\b(map|name)\s*:/.test(a.args ?? '')) throw new Error(`Unsupported attribute argument in ${model.name}: ${line}`);
        const cols = bracket(a.args, '') ?? list(/^\[([^\]]*)\]/.exec(a.args.trim())[1]);
        if (a.name === 'id') model.pk = cols; else if (a.name === 'unique') model.uniques.push(cols); else if (a.name === 'index') model.indexes.push(cols);
        else throw new Error(`Unsupported block attribute ${a.name} in ${model.name}`);
        continue;
      }
      const f = /^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/.exec(line);
      if (!f) throw new Error(`Cannot parse line in ${model.name}: ${line}`);
      const [, name, type, isList, opt, rest] = f;
      const field = { name, type, list: !!isList, optional: !!opt, id: false, unique: false, updatedAt: false, def: null, relation: null, isRelation: names.has(type) };
      for (const a of scanAttrs(rest)) {
        if (a.name === 'id') field.id = true; else if (a.name === 'unique') field.unique = true; else if (a.name === 'updatedAt') field.updatedAt = true;
        else if (a.name === 'default') field.def = a.args.trim();
        else if (a.name === 'relation') field.relation = { fields: bracket(a.args, 'fields'), references: bracket(a.args, 'references'), onDelete: (/onDelete\s*:\s*(\w+)/.exec(a.args) ?? [])[1] ?? null, onUpdate: (/onUpdate\s*:\s*(\w+)/.exec(a.args) ?? [])[1] ?? null };
        else throw new Error(`Unsupported field attribute @${a.name} on ${model.name}.${name}`);
      }
      model.fields.push(field);
    }
    if (!model.pk) { const ids = model.fields.filter((f) => f.id).map((f) => f.name); model.pk = ids; }
    if (!model.pk.length) throw new Error(`Model ${model.name} has no primary key`);
    models.push(model);
  }
  return { enums, models };
}

// ───────────── structure shared by both emitters ─────────────
const SCALAR = { String: 'TEXT', Int: 'INTEGER', Boolean: 'BOOLEAN', DateTime: 'TIMESTAMP(3)', Json: 'JSONB' };
const ACTION = { Cascade: 'CASCADE', SetNull: 'SET NULL', Restrict: 'RESTRICT', NoAction: 'NO ACTION' };

function columns(schema, model, dialect) {
  return model.fields.filter((f) => !f.isRelation).map((f) => {
    const isEnum = !!schema.enums[f.type];
    if (!isEnum && !SCALAR[f.type]) throw new Error(`Unsupported type ${f.type} on ${model.name}.${f.name}`);
    let type = isEnum ? `"${f.type}"` : SCALAR[f.type];
    if (f.list) type += '[]';
    let def = '';
    if (f.def !== null && f.def !== 'cuid()' && !f.updatedAt) {
      if (f.def === 'now()') def = ' DEFAULT CURRENT_TIMESTAMP';
      else if (f.def === '[]') def = dialect === 'pg' ? ` DEFAULT ARRAY[]::${SCALAR[f.type]}[]` : " DEFAULT '[]'";
      else if (/^"/.test(f.def)) def = ` DEFAULT '${f.def.slice(1, -1).replace(/'/g, "''")}'`;
      else if (isEnum) def = dialect === 'pg' ? ` DEFAULT '${f.def}'::"${f.type}"` : ` DEFAULT '${f.def}'`;
      else if (f.type === 'Boolean') def = dialect === 'pg' ? ` DEFAULT ${f.def}` : ` DEFAULT ${f.def === 'true' ? 1 : 0}`;
      else if (/^-?\d+$/.test(f.def)) def = ` DEFAULT ${f.def}`;
      else throw new Error(`Unsupported default ${f.def} on ${model.name}.${f.name}`);
    }
    const notNull = f.optional || f.list ? '' : ' NOT NULL';
    return { name: f.name, type, isEnum, enumName: f.type, notNull, def, list: f.list, bool: f.type === 'Boolean' };
  });
}

function foreignKeys(schema, model) {
  const byName = Object.fromEntries(model.fields.map((f) => [f.name, f]));
  return model.fields.filter((f) => f.isRelation && f.relation?.fields).map((f) => {
    const cols = f.relation.fields, refs = f.relation.references;
    if (!refs || refs.length !== cols.length) throw new Error(`Relation ${model.name}.${f.name} needs fields and references`);
    const anyOptional = cols.some((c) => byName[c].optional);
    const onDelete = ACTION[f.relation.onDelete] ?? (anyOptional ? 'SET NULL' : 'RESTRICT');
    const onUpdate = ACTION[f.relation.onUpdate] ?? 'CASCADE';
    return { name: `${model.name}_${cols.join('_')}_fkey`, cols, table: f.type, refs, onDelete, onUpdate };
  });
}

function indexes(model) {
  const out = [];
  for (const f of model.fields) if (f.unique) out.push({ unique: true, name: `${model.name}_${f.name}_key`, cols: [f.name] });
  for (const c of model.uniques) out.push({ unique: true, name: `${model.name}_${c.join('_')}_key`, cols: c });
  for (const c of model.indexes) out.push({ unique: false, name: `${model.name}_${c.join('_')}_idx`, cols: c });
  return out;
}

export function emitPostgres(schema) {
  const parts = ['-- Initial migration for SkillBridge (PostgreSQL).', '-- Generated from prisma/schema.prisma by backend/scripts/dbtools.mjs. Do not edit by hand; change schema.prisma and create a NEW migration.', ''];
  for (const [name, vals] of Object.entries(schema.enums)) parts.push(`-- CreateEnum\nCREATE TYPE "${name}" AS ENUM (${vals.map((v) => `'${v}'`).join(', ')});\n`);
  for (const m of schema.models) {
    const cols = columns(schema, m, 'pg').map((c) => `    "${c.name}" ${c.type}${c.notNull}${c.def}`);
    cols.push(`    CONSTRAINT "${m.name}_pkey" PRIMARY KEY (${m.pk.map((c) => `"${c}"`).join(',')})`);
    parts.push(`-- CreateTable\nCREATE TABLE "${m.name}" (\n${cols.join(',\n')}\n);\n`);
  }
  for (const m of schema.models) for (const i of indexes(m)) parts.push(`-- CreateIndex\nCREATE ${i.unique ? 'UNIQUE ' : ''}INDEX "${i.name}" ON "${m.name}"(${i.cols.map((c) => `"${c}"`).join(', ')});\n`);
  for (const m of schema.models) for (const k of foreignKeys(schema, m))
    parts.push(`-- AddForeignKey\nALTER TABLE "${m.name}" ADD CONSTRAINT "${k.name}" FOREIGN KEY (${k.cols.map((c) => `"${c}"`).join(', ')}) REFERENCES "${k.table}"(${k.refs.map((c) => `"${c}"`).join(', ')}) ON DELETE ${k.onDelete} ON UPDATE ${k.onUpdate};\n`);
  return parts.join('\n');
}

export function emitSqlite(schema) {
  const out = [];
  for (const m of schema.models) {
    const lines = columns(schema, m, 'sqlite').map((c) => {
      const base = c.isEnum && !c.list ? 'TEXT' : c.bool ? 'INTEGER' : c.type.startsWith('TIMESTAMP') || c.type === 'JSONB' || c.list ? 'TEXT' : c.type.replace(/"/g, '');
      const check = c.isEnum && !c.list ? ` CHECK ("${c.name}" IS NULL OR "${c.name}" IN (${schema.enums[c.enumName].map((v) => `'${v}'`).join(',')}))` : '';
      return `"${c.name}" ${base}${c.notNull}${c.def}${check}`;
    });
    lines.push(`PRIMARY KEY (${m.pk.map((c) => `"${c}"`).join(',')})`);
    for (const k of foreignKeys(schema, m)) lines.push(`FOREIGN KEY (${k.cols.map((c) => `"${c}"`).join(',')}) REFERENCES "${k.table}"(${k.refs.map((c) => `"${c}"`).join(',')}) ON DELETE ${k.onDelete} ON UPDATE ${k.onUpdate}`);
    out.push(`CREATE TABLE "${m.name}" (\n  ${lines.join(',\n  ')}\n);`);
  }
  for (const m of schema.models) for (const i of indexes(m)) out.push(`CREATE ${i.unique ? 'UNIQUE ' : ''}INDEX "${i.name}" ON "${m.name}"(${i.cols.map((c) => `"${c}"`).join(', ')});`);
  return out.join('\n');
}

export const loadSchema = () => parseSchema(fs.readFileSync(schemaPath, 'utf8'));
const LOCK = '# Please do not edit this file manually\n# It should be added in your version-control system (i.e. Git)\nprovider = "postgresql"\n';

// ───────────── commands ─────────────
async function main(cmd) {
  const schema = loadSchema();
  const sql = emitPostgres(schema);
  const dir = path.join(migrationsDir, INIT_NAME);
  if (cmd === 'generate') {
    // Safety: an applied migration must never be rewritten. Refuse as soon as any migration history exists.
    if (fs.existsSync(migrationsDir) && fs.readdirSync(migrationsDir).some((n) => fs.statSync(path.join(migrationsDir, n)).isDirectory())) {
      console.error('REFUSED: prisma/migrations already contains migrations. They may already be applied to a real database and must never be rewritten.\n         Create a NEW additive migration instead: npx prisma migrate dev --name <describe_change>');
      process.exit(1);
    }
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'migration.sql'), sql);
    fs.writeFileSync(path.join(migrationsDir, 'migration_lock.toml'), LOCK);
    console.log(`Wrote ${path.relative(backend, dir)}/migration.sql (${schema.models.length} tables, ${Object.keys(schema.enums).length} enums).`);
  } else if (cmd === 'check') {
    const existing = fs.existsSync(migrationsDir) ? fs.readdirSync(migrationsDir).filter((n) => fs.statSync(path.join(migrationsDir, n)).isDirectory()) : [];
    if (existing.length === 0) { console.error('FAIL: no migration found. Run `npm run db:generate-init` or `npx prisma migrate dev --name init`.'); process.exit(1); }
    if (existing.length > 1) { console.log(`SKIP: ${existing.length} migrations exist; this check only covers the single init migration. Use \`npm run db:verify\` (prisma migrate diff).`); return; }
    const file = path.join(migrationsDir, existing[0], 'migration.sql');
    const have = fs.readFileSync(file, 'utf8');
    if (existing[0] === INIT_NAME && have !== sql) { console.error('FAIL: schema.prisma changed but the init migration was not regenerated.\n      Before the first release run `npm run db:generate-init`; after it, create a new migration with prisma.'); process.exit(1); }
    console.log(`OK: ${existing[0]} matches schema.prisma (${schema.models.length} tables, ${Object.keys(schema.enums).length} enums).`);
  } else if (cmd === 'smoke') {
    let DatabaseSync;
    try { ({ DatabaseSync } = await import('node:sqlite')); } catch { console.log('SKIP: node:sqlite needs Node 22.5 or newer.'); return; }
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(emitSqlite(schema));
    const bad = db.prepare('PRAGMA foreign_key_check').all();
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().length;
    let checks = 0; const ok = (c, msg) => { checks++; if (!c) { console.error('FAIL: ' + msg); process.exit(1); } };
    ok(tables === schema.models.length, `expected ${schema.models.length} tables, got ${tables}`);
    ok(bad.length === 0, 'foreign_key_check reported problems');
    // every foreign key must point at a real table and column
    for (const m of schema.models) for (const fk of db.prepare(`PRAGMA foreign_key_list("${m.name}")`).all()) {
      const cols = db.prepare(`PRAGMA table_info("${fk.table}")`).all().map((c) => c.name);
      ok(cols.includes(fk.to), `${m.name}.${fk.from} -> ${fk.table}.${fk.to} does not exist`);
    }
    // behavioural checks on the real structure
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO "User" (id,email,passwordHash,fullName,createdAt,updatedAt) VALUES ('u1','a@x.test','h','Ana','${now}','${now}')`).run();
    let dup = false; try { db.prepare(`INSERT INTO "User" (id,email,passwordHash,fullName,createdAt,updatedAt) VALUES ('u2','a@x.test','h','Bo','${now}','${now}')`).run(); } catch { dup = true; }
    ok(dup, 'unique email index is not enforced');
    let badEnum = false; try { db.prepare(`INSERT INTO "User" (id,email,passwordHash,fullName,role,createdAt,updatedAt) VALUES ('u3','c@x.test','h','Cy','HACKER','${now}','${now}')`).run(); } catch { badEnum = true; }
    ok(badEnum, 'enum values are not enforced');
    const def = db.prepare(`SELECT role,status,failedLogins FROM "User" WHERE id='u1'`).get();
    ok(def.role === 'STUDENT' && def.status === 'ACTIVE' && def.failedLogins === 0, 'column defaults are wrong');
    let orphan = false; try { db.prepare(`INSERT INTO "Session" (id,userId,tokenHash,expiresAt) VALUES ('s0','nope','t0','${now}')`).run(); } catch { orphan = true; }
    ok(orphan, 'foreign key to User is not enforced');
    db.prepare(`INSERT INTO "Session" (id,userId,tokenHash,expiresAt) VALUES ('s1','u1','t1','${now}')`).run();
    db.prepare(`INSERT INTO "PasswordResetToken" (id,userId,tokenHash,expiresAt) VALUES ('p1','u1','h1','${now}')`).run();
    db.prepare(`INSERT INTO "EmailVerificationToken" (id,userId,tokenHash,expiresAt) VALUES ('e1','u1','eh1','${now}')`).run();
    const uv = db.prepare(`SELECT mustVerifyEmail m, emailVerifiedAt v FROM "User" WHERE id='u1'`).get();
    ok(uv.m === 0 && uv.v === null, 'email verification columns default to false/null');
    db.prepare(`DELETE FROM "User" WHERE id='u1'`).run();
    ok(db.prepare('SELECT COUNT(*) c FROM "Session"').get().c === 0, 'deleting a user must cascade to sessions');
    ok(db.prepare('SELECT COUNT(*) c FROM "PasswordResetToken"').get().c === 0, 'deleting a user must cascade to reset tokens');
    ok(db.prepare('SELECT COUNT(*) c FROM "EmailVerificationToken"').get().c === 0, 'deleting a user must cascade to verification tokens');
    console.log(`OK: SQLite structural smoke test passed (${tables} tables, ${checks} checks). This is NOT a PostgreSQL test.`);
  } else { console.error('Usage: dbtools.mjs generate | check | smoke'); process.exit(2); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv[2]).catch((e) => { console.error(e.message); process.exit(1); });
