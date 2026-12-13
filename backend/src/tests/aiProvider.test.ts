import test from 'node:test';
import assert from 'node:assert/strict';
import { MemAssistantRepo } from './phase7Memory';
import { ADAPTERS, callProvider, ProviderError, ProviderGate, resolveProvider, SUPPORTED_PROVIDERS, testProvider } from '../lib/aiProvider';
import { indexKnowledge, loadKnowledge } from '../lib/careerKnowledge';
import * as ai from '../services/aiAssistantService';

const ix = indexKnowledge(loadKnowledge());
const GEM = { provider: 'gemini', model: 'gemini-test', apiKey: 'GEM-SECRET' };
const OAI = { provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1', model: 'm', apiKey: 'OAI-SECRET' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });
const gemOk = (text: string) => json({ candidates: [{ content: { parts: [{ text }] } }] });
const oaiOk = (text: string) => json({ choices: [{ message: { content: text } }] });
type Seen = { url?: string; init?: RequestInit };
const spy = (res: () => Response | Promise<Response>, seen: Seen = {}): typeof fetch => (async (url: string, init?: RequestInit) => { seen.url = url; seen.init = init; return res(); }) as never;

test('the registry lists every supported provider; each adapter has an id, label and note', () => {
  assert.deepEqual(SUPPORTED_PROVIDERS.map((p) => p.id), ['none', 'ollama', 'openai-compatible', 'gemini', 'anthropic']);
  for (const p of SUPPORTED_PROVIDERS) { assert.ok(p.label.length > 3 && p.note.length > 10); }
  assert.deepEqual(Object.keys(ADAPTERS).sort(), ['anthropic', 'gemini', 'ollama', 'openai-compatible']); assert.equal(SUPPORTED_PROVIDERS.find((p) => p.id === 'gemini')!.keyRequired, true);
});
test('gemini: needs a key, builds the native URL, keeps the key out of the URL', () => {
  assert.deepEqual(resolveProvider({ provider: 'gemini', model: 'm' }), { ok: false, reason: 'key_missing' }); assert.deepEqual(resolveProvider({ provider: 'gemini', apiKey: 'k' }), { ok: false, reason: 'model_missing' });
  const r = resolveProvider({ provider: 'gemini', model: 'gemini 1.5/flash', apiKey: 'k' }); assert.equal(r.ok, true); assert.equal((r as { url: string }).url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini%201.5%2Fflash:generateContent'); assert.ok(!(r as { url: string }).url.includes('k=') );
  assert.deepEqual(resolveProvider({ provider: 'gemini', model: 'm', apiKey: 'k', baseUrl: 'http://evil.example.com' }), { ok: false, reason: 'insecure_url' });
});
test('gemini wire format: system text, model turns, merged same-role turns, key in a header, answer parsed from candidates', async () => {
  const seen: Seen = {};
  const out = await callProvider(GEM, [{ role: 'system', content: 'Be brief.' }, { role: 'user', content: 'Hi' }, { role: 'user', content: 'Are you there?' }, { role: 'assistant', content: 'Yes.' }, { role: 'user', content: 'Good' }], { fetchImpl: spy(() => gemOk('Hello!'), seen) });
  assert.equal(out, 'Hello!'); assert.ok(!seen.url!.includes('GEM-SECRET'), 'the key never appears in the URL (URLs end up in logs)'); assert.equal((seen.init!.headers as Record<string, string>)['x-goog-api-key'], 'GEM-SECRET'); assert.ok(!('Authorization' in (seen.init!.headers as object)));
  const body = JSON.parse(seen.init!.body as string); assert.deepEqual(body.systemInstruction, { parts: [{ text: 'Be brief.' }] });
  assert.deepEqual(body.contents.map((c: { role: string; parts: unknown[] }) => [c.role, c.parts.length]), [['user', 2], ['model', 1], ['user', 1]]); assert.equal(body.generationConfig.maxOutputTokens, 500); assert.ok(!JSON.stringify(body).includes('GEM-SECRET'));
  const noSystem = JSON.parse((await (async () => { const s: Seen = {}; await callProvider(GEM, [{ role: 'user', content: 'x' }], { fetchImpl: spy(() => gemOk('ok'), s) }); return s; })()).init!.body as string); assert.ok(!('systemInstruction' in noSystem));
});
test('gemini errors: a blocked or empty answer is a bad response; http errors do not leak the body', async () => {
  const code = (f: typeof fetch) => callProvider(GEM, [{ role: 'user', content: 'x' }], { fetchImpl: f }).then(() => 'ok', (e: ProviderError) => `${e.code}|${e.message}`);
  assert.match(await code(spy(() => json({ candidates: [{ finishReason: 'SAFETY' }] }))), /^bad_response\|/); assert.match(await code(spy(() => json({ promptFeedback: { blockReason: 'OTHER' } }))), /^bad_response\|/); assert.match(await code(spy(() => json({ candidates: [{ content: { parts: [{ text: 5 }] } }] }))), /^bad_response\|/);
  assert.equal(await code(spy(() => new Response('{"error":"your key GEM-SECRET is invalid"}', { status: 403 }))), 'http|Provider answered with HTTP 403.');
});
test('the same service code works with either wire format', async () => {
  for (const [cfg, ok] of [[GEM, gemOk], [OAI, oaiOk]] as const) assert.equal(await callProvider(cfg, [{ role: 'user', content: 'hi' }], { fetchImpl: spy(() => ok('Same answer')) }), 'Same answer');
});

test('circuit breaker: opens after 3 failures in a row, blocks, allows one trial after the cool-down, closes on success, reopens on failure', () => {
  let t = 1000; const g = new ProviderGate(3, 60_000, () => t);
  assert.equal(g.canCall(), true); g.failure(); g.failure(); assert.equal(g.state().state, 'closed'); g.success(); g.failure(); g.failure(); assert.equal(g.state().state, 'closed', 'a success resets the count'); g.failure();
  assert.deepEqual(g.state(), { state: 'open', consecutiveFailures: 3, retryInSeconds: 60 }); assert.equal(g.canCall(), false); t += 59_000; assert.equal(g.canCall(), false); assert.equal(g.state().retryInSeconds, 1);
  t += 1_001; assert.equal(g.state().state, 'half-open'); assert.equal(g.canCall(), true, 'one trial call'); assert.equal(g.canCall(), false, 'only one at a time while the trial runs');
  g.failure(); assert.equal(g.state().state, 'open'); assert.equal(g.canCall(), false); t += 61_000; assert.equal(g.canCall(), true); g.success(); assert.deepEqual(g.state(), { state: 'closed', consecutiveFailures: 0, retryInSeconds: 0 }); assert.equal(g.canCall(), true); assert.equal(g.canCall(), true);
});

test('connection test: reports ok with latency; failures give a code and a fixed sentence, never the key, address or response body', async () => {
  let t = 0; const clock = () => (t += 40);
  const good = await testProvider(OAI, { fetchImpl: spy(() => oaiOk('ready')), now: clock }); assert.deepEqual(good, { ok: true, latencyMs: 40, sample: 'ready' }); // two clock reads 40 ms apart
  const bad = await testProvider(OAI, { fetchImpl: spy(() => new Response('secret OAI-SECRET echo https://api.example.com/v1', { status: 401 })), now: clock }); assert.equal(bad.ok, false); assert.equal((bad as { code: string }).code, 'http');
  for (const r of [bad, await testProvider(GEM, { fetchImpl: (async () => { throw new TypeError('connect ECONNREFUSED https://generativelanguage.googleapis.com'); }) as never })]) { const j = JSON.stringify(r); assert.ok(!/OAI-SECRET|GEM-SECRET|api\.example|googleapis|ECONNREFUSED/.test(j), j); }
  let called = 0; const none = await testProvider({ provider: 'none' }, { fetchImpl: (async () => { called++; return json({}); }) as never }); assert.equal(none.ok, false); assert.equal(called, 0, 'nothing is called without a configuration'); assert.match((none as { reason: string }).reason, /No provider is configured/);
  assert.match(((await testProvider({ provider: 'gemini', model: 'm' })) as { reason: string }).reason, /needs AI_API_KEY/); assert.match(((await testProvider({ provider: 'openai-compatible', baseUrl: 'http://remote.example.com', model: 'm' })) as { reason: string }).reason, /https/);
  assert.equal(((await testProvider(OAI, { fetchImpl: (async (_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal!.addEventListener('abort', () => { const e = new Error('a'); e.name = 'AbortError'; rej(e); }))) as never, timeoutMs: 20 })) as { code: string }).code, 'timeout');
});

const NOW = new Date('2026-03-10T09:00:00Z');
function world() { const repo = new MemAssistantRepo(); repo.now = NOW; repo.facts_['u1'] = { fullName: 'Ana', skills: [{ name: 'HTML', level: 3, source: 'self' }], enrollments: [], certificates: 0, applications: 0, portfolio: null }; repo.facts_['u2'] = { fullName: 'Bo', skills: [], enrollments: [], certificates: 0, applications: 0, portfolio: null }; return repo; }
const lastAnswer = (repo: MemAssistantRepo) => repo.convs.flatMap((c) => c.messages).filter((m) => m.role === 'ASSISTANT').at(-1) as unknown as { source: string; providerError: string | null; content: string };

test('service: three failures open the breaker, then students get an instant built-in answer without calling the provider; recovery works', async () => {
  const repo = world(); let t = 0; const gate = new ProviderGate(3, 60_000, () => t); let calls = 0; let healthy = false;
  const f = (async () => { calls++; return healthy ? oaiOk('Back online.') : new Response('x', { status: 503 }); }) as never; const ask = (m: string) => ai.chat(repo, OAI, 'u1', { message: m }, { now: NOW, ix, fetchImpl: f, gate });
  for (let i = 0; i < 3; i++) { const r = await ask('what should I learn next?'); assert.equal(r.providerError, 'http'); assert.equal(r.reply.source, 'LOCAL_FALLBACK'); }
  assert.equal(calls, 3); assert.equal(ai.assistantStatus(OAI, gate).temporarilyUnavailable, true);
  const skipped = await ask('jobs?'); assert.equal(calls, 3, 'the provider is not called while the breaker is open'); assert.equal(skipped.providerError, 'circuit_open'); assert.equal(skipped.providerFallback, true); assert.equal(skipped.reply.source, 'LOCAL_FALLBACK'); assert.equal(lastAnswer(repo).providerError, 'circuit_open', 'the reason is stored with the message');
  t = 61_000; healthy = true; const back = await ask('what should I learn next?'); assert.equal(back.reply.source, 'PROVIDER'); assert.equal(back.providerError, null); assert.equal(calls, 4); assert.equal(ai.assistantStatus(OAI, gate).temporarilyUnavailable, false); assert.equal((await ask('again please')).reply.source, 'PROVIDER');
  assert.equal(lastAnswer(repo).providerError, null);
});
test('local mode never touches the breaker or a provider', async () => {
  const repo = world(); const gate = new ProviderGate(1, 60_000, () => 0); let calls = 0;
  for (let i = 0; i < 3; i++) { const r = await ai.chat(repo, { provider: 'none' }, 'u1', { message: 'what should I learn next?' }, { now: NOW, ix, gate, fetchImpl: (async () => { calls++; return json({}); }) as never }); assert.equal(r.providerError, null); }
  assert.equal(calls, 0); assert.equal(gate.state().state, 'closed');
});
test('admin status: shows mode, model, configuration problems and breaker state without the key or address', () => {
  const gate = new ProviderGate(3, 60_000, () => 0);
  const ok = ai.aiAdminStatus(OAI, gate); assert.equal(ok.mode, 'provider'); assert.equal(ok.model, 'm'); assert.equal(ok.configurationProblem, null); assert.deepEqual(ok.breaker, { state: 'closed', consecutiveFailures: 0, retryInSeconds: 0 }); assert.ok(!/OAI-SECRET|api\.example/.test(JSON.stringify(ok)));
  const none = ai.aiAdminStatus({ provider: 'none' }, gate); assert.equal(none.mode, 'local'); assert.equal(none.configurationProblem, null, 'none is a valid choice, not a problem'); assert.equal(none.breaker, null);
  assert.match(ai.aiAdminStatus({ provider: 'gemini', model: 'm' }, gate).configurationProblem!, /AI_API_KEY/); assert.match(ai.aiAdminStatus({ provider: 'ollama' }, gate).configurationProblem!, /AI_MODEL/); assert.match(ai.aiAdminStatus({ provider: 'skynet' }, gate).configurationProblem!, /not one of the supported/); assert.match(ai.aiAdminStatus({ provider: 'openai-compatible', baseUrl: 'http://x.example.com', model: 'm' }, gate).configurationProblem!, /https/);
  gate.failure(); gate.failure(); gate.failure(); assert.equal(ai.aiAdminStatus(OAI, gate).breaker!.state, 'open');
});
test('usage statistics: provider vs built-in answers, fallback rate, failure reasons, students, zero-filled daily series, clamped period', async () => {
  const repo = world(); const gate = new ProviderGate(99, 1, () => 0); const day = (d: string) => new Date(`${d}T10:00:00Z`);
  const say = async (u: string, d: string, cfg: typeof OAI | { provider: string }, f?: typeof fetch) => { repo.now = day(d); return ai.chat(repo, cfg, u, { message: 'what should I learn next?' }, { now: day(d), ix, fetchImpl: f, gate }); };
  await say('u1', '2026-03-08', { provider: 'none' }); await say('u1', '2026-03-09', OAI, spy(() => oaiOk('Hi'))); await say('u2', '2026-03-09', OAI, spy(() => new Response('x', { status: 500 }))); await say('u2', '2026-03-10', OAI, (async () => { throw new TypeError('x'); }) as never); await say('u2', '2026-03-10', OAI, spy(() => oaiOk('Hi again')));
  const u = await ai.aiUsage(repo, 3, new Date('2026-03-10T12:00:00Z'));
  assert.equal(u.days, 3); assert.equal(u.questions, 5); assert.equal(u.answers, 5); assert.equal(u.providerAnswers, 2); assert.equal(u.builtInAnswers, 3); assert.equal(u.students, 2); assert.equal(u.providerAttempts, 4); assert.equal(u.fallbackAfterError, 2); assert.equal(u.fallbackRatePercent, 50); assert.deepEqual(u.failureReasons, { http: 1, network: 1 });
  assert.deepEqual(u.daily, [{ date: '2026-03-08', provider: 0, builtIn: 1 }, { date: '2026-03-09', provider: 1, builtIn: 1 }, { date: '2026-03-10', provider: 1, builtIn: 1 }]);
  const narrow = await ai.aiUsage(repo, 1, new Date('2026-03-10T12:00:00Z')); assert.equal(narrow.answers, 2); assert.equal((await ai.aiUsage(repo, 999, new Date('2026-03-10T12:00:00Z'))).days, 30); assert.equal((await ai.aiUsage(repo, 0, new Date('2026-03-10T12:00:00Z'))).days, 1);
  const empty = await ai.aiUsage(world(), 7, NOW); assert.equal(empty.fallbackRatePercent, null); assert.equal(empty.daily.length, 7);
});
