import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

// The configuration checker and the shared database-identity helper protect the real database and catch unusable production settings.
const load = async () => ({
  cfg: await import(path.resolve(__dirname, '../../../scripts/check-config.mjs')),
  db: await import(path.resolve(__dirname, '../../scripts/dburl.mjs')),
});
const good = { DATABASE_URL: 'postgresql://u:p@localhost:5432/skillbridge', TEST_DATABASE_URL: 'postgresql://u:p@localhost:5432/skillbridge_test', SHADOW_DATABASE_URL: 'postgresql://u:p@localhost:5432/skillbridge_shadow', SEED_ADMIN_EMAIL: 'admin@example.com', SEED_ADMIN_PASSWORD: 'A-long-admin-pass-9', SEED_DEMO_PASSWORD: 'Another-long-pass-1' };
const errs = (r: { level: string; name: string }[]) => r.filter((x) => x.level === 'error').map((x) => x.name);

test('database identity: the same database is recognised however the URL is spelled', async () => {
  const { db } = await load();
  assert.ok(db.sameDatabase('postgres://a:b@localhost/app', 'postgresql://x:y@127.0.0.1:5432/app?sslmode=disable'));
  assert.ok(db.sameDatabase('postgresql://a:b@[::1]:5432/app', 'postgresql://a:b@localhost/app'));
  assert.ok(db.sameDatabase('postgresql://a:b@localhost/app?schema=public', 'postgresql://a:b@localhost/app'));
  assert.ok(!db.sameDatabase('postgresql://a:b@localhost/app', 'postgresql://a:b@localhost/app_test'), 'different name');
  assert.ok(!db.sameDatabase('postgresql://a:b@localhost:5433/app', 'postgresql://a:b@localhost:5432/app'), 'different port');
  assert.ok(!db.sameDatabase('postgresql://a:b@db.example.com/app', 'postgresql://a:b@localhost/app'), 'different host');
  assert.ok(!db.sameDatabase('postgresql://a:b@localhost/app?schema=other', 'postgresql://a:b@localhost/app'), 'different schema');
  assert.ok(!db.sameDatabase('not a url', 'not a url'), 'garbage is never "the same"'); assert.ok(!db.sameDatabase('mysql://a@h/app', 'mysql://a@h/app'));
  assert.equal(db.describeDb('postgresql://user:SECRET@localhost/app'), '"app" on localhost:5432'); assert.ok(!db.describeDb('postgresql://user:SECRET@localhost/app').includes('SECRET'));
});

test('config check: a sound development setup has no errors; secrets are never in any message', async () => {
  const { cfg } = await load();
  const r = cfg.checkConfig({ ...good, CLIENT_ORIGIN: 'http://localhost:5173' });
  assert.deepEqual(errs(r), []);
  const everything = JSON.stringify(cfg.checkConfig({ ...good, AI_PROVIDER: 'gemini', AI_API_KEY: 'KEY-SHOULD-NEVER-APPEAR', AI_MODEL: 'm', MAIL_DRIVER: 'smtp', SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'PASS-SHOULD-NEVER-APPEAR', MAIL_FROM: 'a@b.co' }));
  for (const secret of ['KEY-SHOULD-NEVER-APPEAR', 'PASS-SHOULD-NEVER-APPEAR', 'A-long-admin-pass-9', 'Another-long-pass-1', ':p@']) assert.ok(!everything.includes(secret), `leaked ${secret}`);
});

test('config check: the test and shadow databases may never be the real database', async () => {
  const { cfg } = await load();
  assert.ok(errs(cfg.checkConfig({ ...good, TEST_DATABASE_URL: 'postgres://x:y@127.0.0.1/skillbridge?sslmode=disable' })).includes('TEST_DATABASE_URL'));
  assert.ok(errs(cfg.checkConfig({ ...good, SHADOW_DATABASE_URL: good.DATABASE_URL })).includes('SHADOW_DATABASE_URL'));
  assert.ok(errs(cfg.checkConfig({ ...good, SHADOW_DATABASE_URL: good.TEST_DATABASE_URL })).includes('SHADOW_DATABASE_URL'));
  assert.ok(errs(cfg.checkConfig({ ...good, TEST_DATABASE_URL: 'postgresql://u:p@localhost/scratch' })).includes('TEST_DATABASE_URL'), 'test database name must contain "test"');
  assert.deepEqual(errs(cfg.checkConfig({ DATABASE_URL: good.DATABASE_URL })), [], 'both are optional');
});

test('config check: production rules (https origin, encrypted SMTP, strong passwords, proxy)', async () => {
  const { cfg } = await load();
  const prod = { ...good, NODE_ENV: 'production', CLIENT_ORIGIN: 'https://learn.example.com', TRUST_PROXY: '1' };
  assert.deepEqual(errs(cfg.checkConfig(prod)), []);
  assert.ok(errs(cfg.checkConfig({ ...prod, CLIENT_ORIGIN: 'http://learn.example.com' })).includes('CLIENT_ORIGIN'));
  assert.ok(errs(cfg.checkConfig({ ...prod, MAIL_DRIVER: 'smtp', SMTP_HOST: 'h', SMTP_SECURITY: 'none' })).includes('SMTP_SECURITY'));
  assert.ok(errs(cfg.checkConfig({ ...prod, SEED_ADMIN_PASSWORD: 'Password12345' })).includes('SEED_ADMIN_PASSWORD'), 'a well-known password is an error in production');
  assert.ok(!errs(cfg.checkConfig({ ...good, SEED_ADMIN_PASSWORD: 'Password12345' })).includes('SEED_ADMIN_PASSWORD'), '...but only a warning in development');
  assert.ok(cfg.checkConfig({ ...prod, TRUST_PROXY: '0' }).some((x: { level: string; name: string }) => x.level === 'warn' && x.name === 'TRUST_PROXY'));
  assert.ok(errs(cfg.checkConfig({ ...prod, MAIL_DRIVER: 'webhook', MAIL_WEBHOOK_URL: 'http://hook.example.com' })).includes('MAIL_WEBHOOK_URL'));
});

test('config check: SMTP and AI settings must be complete and consistent', async () => {
  const { cfg } = await load();
  assert.ok(errs(cfg.checkConfig({ ...good, MAIL_DRIVER: 'smtp' })).includes('SMTP_HOST'));
  assert.ok(errs(cfg.checkConfig({ ...good, MAIL_DRIVER: 'smtp', SMTP_HOST: 'h', SMTP_USER: 'u' })).includes('SMTP_PASS'));
  assert.ok(errs(cfg.checkConfig({ ...good, MAIL_DRIVER: 'carrier-pigeon' })).includes('MAIL_DRIVER'));
  assert.deepEqual(errs(cfg.checkConfig({ ...good, MAIL_DRIVER: 'smtp', SMTP_HOST: 'smtp.example.com', SMTP_PORT: '587', SMTP_SECURITY: 'starttls', SMTP_USER: 'u', SMTP_PASS: 'p', MAIL_FROM: 'a@b.co' })), []);
  assert.ok(errs(cfg.checkConfig({ ...good, AI_PROVIDER: 'anthropic' })).includes('AI_API_KEY'));
  assert.ok(errs(cfg.checkConfig({ ...good, AI_PROVIDER: 'anthropic', AI_API_KEY: 'k' })).includes('AI_MODEL'));
  assert.ok(errs(cfg.checkConfig({ ...good, AI_PROVIDER: 'openai-compatible', AI_API_KEY: 'k', AI_MODEL: 'm' })).includes('AI_BASE_URL'));
  assert.ok(errs(cfg.checkConfig({ ...good, AI_PROVIDER: 'openai-compatible', AI_API_KEY: 'k', AI_MODEL: 'm', AI_BASE_URL: 'http://api.example.com/v1' })).includes('AI_BASE_URL'), 'plain http to a hosted provider is refused');
  assert.deepEqual(errs(cfg.checkConfig({ ...good, AI_PROVIDER: 'ollama', AI_MODEL: 'llama3', AI_BASE_URL: 'http://localhost:11434' })), [], 'local Ollama may use http and needs no key');
  assert.ok(errs(cfg.checkConfig({ ...good, AI_PROVIDER: 'skynet' })).includes('AI_PROVIDER'));
  assert.deepEqual(errs(cfg.checkConfig({ ...good, AI_PROVIDER: 'none' })), []);
});

test('config check: the list of AI providers matches the adapters the backend really has', async () => {
  const { cfg } = await load(); const { ADAPTERS } = await import('../lib/aiProvider');
  assert.deepEqual(Object.keys(cfg.AI_PROVIDERS).filter((k) => k !== 'none').sort(), Object.keys(ADAPTERS).sort());
});
