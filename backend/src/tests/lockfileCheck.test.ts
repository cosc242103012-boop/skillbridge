import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

const load = () => import(path.resolve(__dirname, '../../../scripts/check-lockfiles.mjs'));
const pkg = { dependencies: { express: '^4.19.2', zod: '^3.23.8' }, devDependencies: { typescript: '^5.6.3' } };
const lock = (over: Record<string, unknown> = {}) => ({ lockfileVersion: 3, packages: { '': { dependencies: { ...pkg.dependencies }, devDependencies: { ...pkg.devDependencies } }, 'node_modules/express': {}, 'node_modules/zod': {}, 'node_modules/typescript': {}, ...over } });

test('lockfile check: a matching lockfile passes', async () => { const { checkLockfile } = await load(); assert.deepEqual(checkLockfile(pkg, lock()), []); });
test('lockfile check: a missing lockfile is reported with the fix', async () => { const { checkLockfile } = await load(); assert.match(checkLockfile(pkg, null)[0], /missing.*lock:create/); });
test('lockfile check: drift between package.json and the lockfile is found in both directions', async () => {
  const { checkLockfile } = await load();
  const changed = lock(); (changed.packages as any)[''].dependencies.zod = '^3.20.0'; assert.match(checkLockfile(pkg, changed).join('|'), /"zod" is "\^3\.23\.8" in package\.json but "\^3\.20\.0" in the lockfile/);
  const added = { ...pkg, dependencies: { ...pkg.dependencies, helmet: '^7.0.0' } }; assert.match(checkLockfile(added, lock()).join('|'), /"helmet" is in package\.json but not in the lockfile/);
  const removed = { ...pkg, dependencies: { express: pkg.dependencies.express } }; assert.match(checkLockfile(removed, lock()).join('|'), /"zod" is in the lockfile but no longer in package\.json/);
});
test('lockfile check: a dependency with no resolved entry and an ancient lockfile format are reported', async () => {
  const { checkLockfile } = await load();
  const hollow = lock(); delete (hollow.packages as any)['node_modules/express']; assert.match(checkLockfile(pkg, hollow).join('|'), /"express" has no resolved entry/);
  assert.match(checkLockfile(pkg, { ...lock(), lockfileVersion: 1 }).join('|'), /too old/);
});
