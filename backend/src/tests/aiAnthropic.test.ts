import test from 'node:test';
import assert from 'node:assert/strict';
import { callProvider, resolveProvider, ProviderError, testProvider } from '../lib/aiProvider';

const ANT = { provider: 'anthropic', model: 'claude-test-model', apiKey: 'ANT-SECRET' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });
type Seen = { url?: string; init?: RequestInit };
const spy = (res: () => Response, seen: Seen = {}): typeof fetch => (async (url: string, init?: RequestInit) => { seen.url = url; seen.init = init; return res(); }) as never;
const antOk = (text: string) => json({ id: 'msg_1', type: 'message', role: 'assistant', content: [{ type: 'text', text }], stop_reason: 'end_turn' });

test('anthropic: needs a model and a key, uses the native messages URL, keeps the https rule', () => {
  assert.deepEqual(resolveProvider({ provider: 'anthropic', apiKey: 'k' }), { ok: false, reason: 'model_missing' });
  assert.deepEqual(resolveProvider({ provider: 'anthropic', model: 'm' }), { ok: false, reason: 'key_missing' });
  assert.deepEqual(resolveProvider(ANT), { ok: true, url: 'https://api.anthropic.com/v1/messages', model: 'claude-test-model', apiKey: 'ANT-SECRET' });
  assert.deepEqual(resolveProvider({ ...ANT, baseUrl: 'http://evil.example.com/v1' }), { ok: false, reason: 'insecure_url' });
});

test('anthropic wire format: x-api-key and version headers, system field, merged same-role turns, user first, max_tokens present', async () => {
  const seen: Seen = {};
  const out = await callProvider(ANT, [
    { role: 'system', content: 'Be brief.' }, { role: 'assistant', content: 'Welcome back' },
    { role: 'user', content: 'Hi' }, { role: 'user', content: 'Are you there?' }, { role: 'assistant', content: 'Yes.' }, { role: 'user', content: 'Great' },
  ], { fetchImpl: spy(() => antOk('Hello!'), seen) });
  assert.equal(out, 'Hello!');
  const h = seen.init!.headers as Record<string, string>;
  assert.equal(h['x-api-key'], 'ANT-SECRET'); assert.equal(h['anthropic-version'], '2023-06-01'); assert.ok(!seen.url!.includes('ANT-SECRET'), 'the key never appears in the URL');
  assert.ok(!('Authorization' in h), 'Anthropic does not use a Bearer header');
  const body = JSON.parse(seen.init!.body as string);
  assert.equal(body.system, 'Be brief.'); assert.equal(body.model, 'claude-test-model'); assert.equal(body.max_tokens, 500);
  assert.deepEqual(body.messages.map((m: { role: string }) => m.role), ['user', 'assistant', 'user'], 'leading assistant turn dropped, consecutive user turns merged');
  assert.equal(body.messages[0].content, 'Hi\n\nAre you there?');
  assert.ok(!body.messages.some((m: { role: string }) => m.role === 'system'));
  const noSys = JSON.parse((await (async () => { const s: Seen = {}; await callProvider(ANT, [{ role: 'user', content: 'x' }], { fetchImpl: spy(() => antOk('ok'), s) }); return s; })()).init!.body as string);
  assert.ok(!('system' in noSys), 'no empty system field when there is no system prompt');
});

test('anthropic responses: text blocks are joined; non-text, empty or malformed replies are bad responses; HTTP errors never leak the body', async () => {
  const run = (f: typeof fetch) => callProvider(ANT, [{ role: 'user', content: 'x' }], { fetchImpl: f }).then((v) => v, (e: ProviderError) => `${e.code}|${e.message}`);
  assert.equal(await run(spy(() => json({ content: [{ type: 'text', text: 'Part one. ' }, { type: 'tool_use', id: 't' }, { type: 'text', text: 'Part two.' }] }))), 'Part one. Part two.');
  assert.match(String(await run(spy(() => json({ content: [{ type: 'tool_use', id: 't' }] })))), /^bad_response\|/);
  assert.match(String(await run(spy(() => json({ content: [] })))), /^bad_response\|/);
  assert.match(String(await run(spy(() => json({ error: 'nope' })))), /^bad_response\|/);
  assert.equal(await run(spy(() => new Response('{"error":{"message":"invalid x-api-key ANT-SECRET"}}', { status: 401 }))), 'http|Provider answered with HTTP 401.');
});

test('anthropic: the admin "test provider" action works end to end with a fake fetch', async () => {
  const r = await testProvider(ANT, { fetchImpl: spy(() => antOk('pong')) }) as { ok: boolean };
  assert.equal(r.ok, true);
});
