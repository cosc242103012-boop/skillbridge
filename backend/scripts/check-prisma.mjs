#!/usr/bin/env node
// npm run check:prisma   Confirms that the Prisma Client was really generated from prisma/schema.prisma, with its types.
// Why this exists: if the client is not generated, TypeScript reports that @prisma/client has no PrismaClient, Prisma namespace or enums.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

export function checkPrismaClient(backendDir) {
  const problems = [];
  const schema = path.join(backendDir, 'prisma', 'schema.prisma');
  if (!fs.existsSync(schema)) return [`prisma/schema.prisma was not found at ${schema}`];
  const pkg = path.join(backendDir, 'node_modules', '@prisma', 'client');
  if (!fs.existsSync(pkg)) return ['@prisma/client is not installed. Run: npm install   (in the backend folder)'];
  const gen = path.join(backendDir, 'node_modules', '.prisma', 'client');
  const dts = path.join(gen, 'index.d.ts');
  if (!fs.existsSync(dts)) return ['the Prisma Client has not been generated (node_modules/.prisma/client/index.d.ts is missing). Run: npx prisma generate   (in the backend folder)'];
  const text = fs.readFileSync(dts, 'utf8');
  if (!/export class PrismaClient/.test(text)) problems.push('the generated client has no PrismaClient class (a stub from an installation that skipped generation). Run: npx prisma generate');
  const sch = fs.readFileSync(schema, 'utf8');
  const enums = [...sch.matchAll(/^enum\s+(\w+)/gm)].map((m) => m[1]);
  const missing = enums.filter((e) => !new RegExp(`export const ${e}\\b`).test(text));
  if (missing.length) problems.push(`the generated client is out of date: it lacks ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? '...' : ''}. Run: npx prisma generate`);
  const models = [...sch.matchAll(/^model\s+(\w+)/gm)].map((m) => m[1]);
  const noModel = models.filter((m) => !new RegExp(`export type ${m} =`).test(text));
  if (noModel.length) problems.push(`the generated client lacks model type(s): ${noModel.slice(0, 4).join(', ')}. Run: npx prisma generate`);
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const probs = checkPrismaClient(dir);
  if (probs.length) { console.log('FAIL  Prisma Client check'); for (const p of probs) console.log('   - ' + p); console.log('\nOn Windows, if "prisma generate" reports EPERM, close any running backend (npm run dev:backend) and try again.'); process.exit(1); }
  console.log(`ok    Prisma Client is generated and matches the schema (${[...fs.readFileSync(path.join(dir, 'prisma/schema.prisma'), 'utf8').matchAll(/^model\s+\w+/gm)].length} models, ${[...fs.readFileSync(path.join(dir, 'prisma/schema.prisma'), 'utf8').matchAll(/^enum\s+\w+/gm)].length} enums).`);
}
