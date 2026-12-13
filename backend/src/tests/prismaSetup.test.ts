import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const load = () => import(path.resolve(__dirname, '../../scripts/check-prisma.mjs'));
const SCHEMA = 'enum UserRole { STUDENT ADMIN }\nmodel User { id String @id }\nmodel Course { id String @id }\n';
function fixture(dts: string | null, withClientPkg = true) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-prisma-')); fs.mkdirSync(path.join(dir, 'prisma'), { recursive: true }); fs.writeFileSync(path.join(dir, 'prisma/schema.prisma'), SCHEMA);
  if (withClientPkg) fs.mkdirSync(path.join(dir, 'node_modules/@prisma/client'), { recursive: true });
  if (dts !== null) { fs.mkdirSync(path.join(dir, 'node_modules/.prisma/client'), { recursive: true }); fs.writeFileSync(path.join(dir, 'node_modules/.prisma/client/index.d.ts'), dts); }
  return dir;
}
const GOOD = 'export class PrismaClient {}\nexport const UserRole: { STUDENT: "STUDENT"; ADMIN: "ADMIN" };\nexport type User = {};\nexport type Course = {};\n';

test('prisma check: a correctly generated client passes', async () => { const { checkPrismaClient } = await load(); assert.deepEqual(checkPrismaClient(fixture(GOOD)), []); });
test('prisma check: not installed, not generated, stub and outdated clients each get a specific instruction', async () => {
  const { checkPrismaClient } = await load();
  assert.match(checkPrismaClient(fixture(null, false))[0], /not installed.*npm install/);
  assert.match(checkPrismaClient(fixture(null))[0], /not been generated.*npx prisma generate/);
  assert.match(checkPrismaClient(fixture('export {}\n')).join('|'), /no PrismaClient class/);
  assert.match(checkPrismaClient(fixture('export class PrismaClient {}\nexport type User = {};\nexport type Course = {};\n')).join('|'), /lacks UserRole/);
  assert.match(checkPrismaClient(fixture(GOOD.replace('export type Course = {};\n', ''))).join('|'), /lacks model type\(s\): Course/);
});

// The root cause of "Prisma types are missing" at the TypeScript step: the client was never generated. These guards keep the scripts correct.
const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8'));
test('backend scripts: the client is generated on install, before every type-check and build, from an explicit schema path', () => {
  assert.equal(pkg.scripts.postinstall, 'prisma generate');
  assert.match(pkg.scripts.typecheck, /^prisma generate && tsc/); assert.match(pkg.scripts.build, /^prisma generate && tsc/);
  assert.equal(pkg.prisma.schema, 'prisma/schema.prisma');
});
test('backend dependencies: prisma and @prisma/client are the same exact version (a mismatch breaks generation)', () => {
  assert.match(pkg.dependencies['@prisma/client'], /^\d+\.\d+\.\d+$/); assert.equal(pkg.dependencies['@prisma/client'], pkg.devDependencies.prisma);
});
