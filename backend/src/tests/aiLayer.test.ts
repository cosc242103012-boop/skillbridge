import test from 'node:test';
import assert from 'node:assert/strict';
import { MemAssistantRepo } from './phase7Memory';
import { ADAPTERS, callProvider, ProviderError, ProviderGate, resolveProvider, SUPPORTED_PROVIDERS, testProvider } from '../lib/aiProvider';
import { indexKnowledge, loadKnowledge } from '../lib/careerKnowledge';
import * as ai from '../services/aiAssistantService';

const ix = indexKnowledge(loadKnowledge()); const NOW = new Date('2026-03-10T09:00:00Z');
const GEM = { provider: 'gemini', model: 'gemini-test', apiKey: 'SECRET-KEY' };
const OAI = { provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1', model: 'm', apiKey: 'SECRET-KEY' };
type Seen = { url?: string; init?: RequestInit };
const gemOk = (text: string, seen?: Seen): typeof fetch => (async (url: string, init?: RequestInit) => { if (seen) { seen.url = url; seen.init = init; } return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 }); }) as never;
const oaiOk = (text: string): typeof fetch => (async () => new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), { status: 200 })) as never;
const down = (async () => { throw new TypeError('fetch failed'); }) as never;

test('the registry lists every provider the build can talk to, and unknown ones are refused', () => {
  assert.deepEqual(SUPPORTED_PROVIDERS.map((p) => p.id), ['none', 'ollama', 'openai-compatible', 'gemini', 'anthropic']); assert.deepEqual(Object.keys(ADAPTERS).sort(), ['anthropic', 'gemini', 'ollama', 'openai-compatible']);
  assert.deepEqual(resolveProvider({ provider: 'skynet', model: 'm', baseUrl: 'https://x.io' }), { ok: false, reason: 'unknown_provider' });
  assert.equal(SUPPORTED_PROVIDERS.find((p) => p.id === 'gemini')!.keyRequired, true); assert.equal(SUPPORTED_PROVIDERS.find((p) => p.id === 'ollama')!.keyRequired, false);
  assert.ok(SUPPORTED_PROVIDERS.every((p) => p.note.length > 10 && p.label.length > 3));
});
test('gemini resolution: needs a model and a key, uses its own https endpoint, encodes the model name, keeps the https rule', () => {
  assert.deepEqual(resolveProvider({ provider: 'gemini', apiKey: 'k' }), { ok: false, reason: 'model_missing' }); assert.deepEqual(resolveProvider({ provider: 'gemini', model: 'm' }), { ok: false, reason: 'key_missing' }); assert.deepEqual(resolveProvider({ provider: 'gemini', model: 'm', apiKey: '  ' }), { ok: false, reason: 'key_missing' });
  assert.deepEqual(resolveProvider(GEM), { ok: true, url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent', model: 'gemini-test', apiKey: 'SECRET-KEY' });
  assert.equal((resolveProvider({ ...GEM, model: 'a/b c' }) as { url: string }).url.endsWith('/models/a%2Fb%20c:generateContent'), true);
  assert.deepEqual(resolveProvider({ ...GEM, baseUrl: 'http://proxy.example.com/v1beta' }), { ok: false, reason: 'insecure_url' }); assert.equal(resolveProvider({ ...GEM, baseUrl: 'http://localhost:9000/v1beta' }).ok, true);
});
test('gemini wire format: key in a header (never the URL), system text separated, roles mapped, consecutive turns merged, answer parts joined', async () => {
  const seen: Seen = {};
  const out = await callProvider(GEM, [{ role: 'system', content: 'Be brief.' }, { role: 'user', content: 'Hi' }, { role: 'user', content: 'Again' }, { role: 'assistant', content: 'Hello' }, { role: 'user', content: 'Question?' }], { fetchImpl: ((u: string, i: RequestInit) => { seen.url = u; seen.init = i; return Promise.resolve(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Part one. ' }, { text: 'Part two.' }] } }] }), { status: 200 })); }) as never });
  assert.equal(out, 'Part one. Part two.'); assert.ok(!seen.url!.includes('SECRET-KEY') && !seen.url!.includes('key='), 'the key is not in the URL'); assert.equal((seen.init!.headers as Record<string, string>)['x-goog-api-key'], 'SECRET-KEY');
  const body = JSON.parse(seen.init!.body as string); assert.deepEqual(body.systemInstruction, { parts: [{ text: 'Be brief.' }] }); assert.deepEqual(body.contents.map((c: { role: string }) => c.role), ['user', 'model', 'user']); assert.equal(body.contents[0].parts.length, 2, 'consecutive user turns merged');
  assert.equal(body.generationConfig.maxOutputTokens, 500); assert.ok(!('messages' in body) && !('model' in body), 'no OpenAI-style fields leak into the native format');
});
test('gemini responses that are blocked, empty or malformed are bad responses; HTTP errors never copy the body', async () => {
  const code = async (f: typeof fetch) => callProvider(GEM, [{ role: 'user', content: 'x' }], { fetchImpl: f }).then(() => 'ok', (e: ProviderError) => `${e.code}|${e.message}`);
  const json = (o: unknown, status = 200) => (async () => new Response(JSON.stringify(o), { status })) as never;
  assert.match(await code(json({ candidates: [] })), /^bad_response/); assert.match(await code(json({ promptFeedback: { blockReason: 'SAFETY' } })), /^bad_response/); assert.match(await code(json({ candidates: [{ content: { parts: [{ text: 42 }] } }] })), /^bad_response/); assert.match(await code(json({ candidates: [{ content: { parts: [] } }] })), /^bad_response/);
  assert.match(await code(json({ error: { message: 'API key not valid: SECRET-KEY' } }, 400)), /^http\|Provider answered with HTTP 400\.$/);
});
test('the same conversation works through either adapter without the service knowing which', async () => {
  const repo = new MemAssistantRepo(); repo.now = NOW; repo.facts_['u'] = { fullName: 'Ana', skills: [{ name: 'HTML', level: 3, source: 'self' }], enrollments: [], certificates: 0, applications: 0, portfolio: null };
  const a = await ai.chat(repo, GEM, 'u', { message: 'What should I learn next?' }, { now: NOW, ix, fetchImpl: gemOk('Learn JavaScript.'), gate: new ProviderGate() });
  const b = await ai.chat(repo, OAI, 'u', { message: 'What should I learn next?' }, { now: NOW, ix, fetchImpl: oaiOk('Learn JavaScript.'), gate: new ProviderGate() });
  assert.deepEqual([a.reply.source, a.reply.content], [b.reply.source, b.reply.content]); assert.equal(a.reply.source, 'PROVIDER');
});

test('circuit breaker: opens after repeated failures, allows exactly one trial after the cool-down, closes on success, reopens on failure', () => {
  let t = 1_000_000; const g = new ProviderGate(3, 60_000, () => t);
  assert.deepEqual(g.state(), { state: 'closed', consecutiveFailures: 0, retryInSeconds: 0 }); g.failure(); g.failure(); assert.equal(g.canCall(), true, 'two failures are not enough'); g.success(); g.failure(); g.failure(); assert.equal(g.canCall(), true, 'a success resets the count');
  g.failure(); assert.equal(g.canCall(), false); assert.deepEqual(g.state(), { state: 'open', consecutiveFailures: 3, retryInSeconds: 60 });
  t += 30_000; assert.equal(g.canCall(), false); assert.equal(g.state().retryInSeconds, 30);
  t += 30_001; assert.equal(g.state().state, 'half-open'); assert.equal(g.canCall(), true, 'one trial'); assert.equal(g.canCall(), false, 'but only one at a time');
  g.failure(); assert.equal(g.state().state, 'open'); assert.equal(g.canCall(), false, 'a failed trial closes the door again for a full cool-down');
  t += 60_001; assert.equal(g.canCall(), true); g.success(); assert.deepEqual(g.state(), { state: 'closed', consecutiveFailures: 0, retryInSeconds: 0 }); assert.equal(g.canCall(), true);
});
test('breaker in the service: a dead provider is skipped at once, the reason is saved, and the provider is retried after the cool-down', async () => {
  const repo = new MemAssistantRepo(); repo.now = NOW; repo.facts_['u'] = { fullName: 'Ana', skills: [], enrollments: [], certificates: 0, applications: 0, portfolio: null };
  let t = 5_000_000; const gate = new ProviderGate(3, 60_000, () => t); let calls = 0; const counting = (async () => { calls++; throw new TypeError('fetch failed'); }) as never;
  const ask = (f: typeof fetch) => ai.chat(repo, OAI, 'u', { message: 'what should I learn next?' }, { now: NOW, ix, fetchImpl: f, gate });
  for (let i = 0; i < 3; i++) { const r = await ask(counting); assert.equal(r.providerError, 'network'); assert.equal(r.reply.source, 'LOCAL_FALLBACK'); }
  assert.equal(calls, 3); assert.equal(ai.assistantStatus(OAI, gate).temporarilyUnavailable, true);
  const skipped = await ask(counting); assert.equal(calls, 3, 'the provider was not called at all'); assert.equal(skipped.providerError, 'circuit_open'); assert.equal(skipped.providerFallback, true); assert.match(skipped.reply.content, /Skills I would learn next/);
  t += 61_000; const healed = await ask(oaiOk('Back online.')); assert.equal(healed.reply.source, 'PROVIDER'); assert.equal(ai.assistantStatus(OAI, gate).temporarilyUnavailable, false);
  const saved = repo.convs.flatMap((c) => c.messages).filter((m) => m.role === 'ASSISTANT') as { providerError?: string | null; source: string }[]; assert.deepEqual(saved.map((m) => m.providerError ?? null), ['network', 'network', 'network', 'circuit_open', null]);
  assert.equal(ai.assistantStatus({ provider: 'none' }, gate).temporarilyUnavailable, false);
});

test('connection test: reports latency and a short sample, or a failure code with a fixed sentence, and never leaks the key, the address or the provider body', async () => {
  let t = 0; const clock = () => (t += 40);
  const ok = await testProvider(OAI, { fetchImpl: oaiOk('ready'), now: clock }); assert.deepEqual(ok, { ok: true, latencyMs: 40, sample: 'ready' });
  const cases: [typeof fetch, string][] = [[down, 'network'], [(async () => new Response('SECRET-KEY echoed https://api.example.com', { status: 401 })) as never, 'http'], [(async () => new Response('nope', { status: 200 })) as never, 'bad_response']];
  for (const [f, code] of cases) { const r = await testProvider(OAI, { fetchImpl: f, now: clock }); assert.equal(r.ok, false); assert.equal((r as { code: string }).code, code); const j = JSON.stringify(r); assert.ok(!j.includes('SECRET-KEY') && !j.includes('api.example.com'), `no secret in ${code} result`); }
  const hang = await testProvider(OAI, { fetchImpl: ((_u: string, i: RequestInit) => new Promise((_r, rej) => i.signal!.addEventListener('abort', () => { const e = new Error('x'); e.name = 'AbortError'; rej(e); }))) as never, timeoutMs: 20, now: clock }); assert.equal((hang as { code: string }).code, 'timeout');
  assert.match((await testProvider({ provider: 'none' }, {}) as { reason: string }).reason, /No provider is configured/); assert.match((await testProvider({ provider: 'gemini', model: 'm' }, {}) as { reason: string }).reason, /needs AI_API_KEY/); assert.match((await testProvider({ provider: 'openai-compatible', baseUrl: 'http://remote.example.com', model: 'm' }, {}) as { reason: string }).reason, /must use https/);
});
test('admin status: shows the mode, model, breaker and supported providers, and explains a half-finished configuration; the key never appears', () => {
  const none = ai.aiAdminStatus({ provider: 'none' }); assert.equal(none.mode, 'local'); assert.equal(none.configurationProblem, null); assert.equal(none.breaker, null); assert.equal(none.supportedProviders.length, 5);
  const ok = ai.aiAdminStatus(GEM, new ProviderGate()); assert.equal(ok.mode, 'provider'); assert.equal(ok.model, 'gemini-test'); assert.equal(ok.breaker!.state, 'closed'); assert.ok(!JSON.stringify(ok).includes('SECRET-KEY'));
  assert.match(ai.aiAdminStatus({ provider: 'gemini', model: 'm' }).configurationProblem!, /needs AI_API_KEY/); assert.match(ai.aiAdminStatus({ provider: 'ollama' }).configurationProblem!, /AI_MODEL is not set/); assert.match(ai.aiAdminStatus({ provider: 'skynet' }).configurationProblem!, /not one of the supported/);
  assert.match(ai.aiAdminStatus({ provider: 'openai-compatible', baseUrl: 'http://remote.example.com', model: 'm' }).configurationProblem!, /https/);
});
test('usage statistics: answers by source, fallback rate, reasons, distinct students, one row per day with zeros', async () => {
  const repo = new MemAssistantRepo(); const c1 = await repo.createConversation('u1', 't'); const c2 = await repo.createConversation('u2', 't');
  const at = (iso: string) => { repo.now = new Date(iso); return repo.now; };
  at('2026-03-10T08:00:00Z'); await repo.addMessages(c1.id, [{ role: 'USER', content: 'q', source: null }, { role: 'ASSISTANT', content: 'a', source: 'PROVIDER' }]);
  at('2026-03-10T08:05:00Z'); await repo.addMessages(c1.id, [{ role: 'USER', content: 'q', source: null }, { role: 'ASSISTANT', content: 'a', source: 'LOCAL_FALLBACK', providerError: 'timeout' }]);
  at('2026-03-08T10:00:00Z'); await repo.addMessages(c2.id, [{ role: 'USER', content: 'q', source: null }, { role: 'ASSISTANT', content: 'a', source: 'LOCAL_FALLBACK', providerError: 'circuit_open' }]);
  at('2026-03-09T10:00:00Z'); await repo.addMessages(c2.id, [{ role: 'USER', content: 'q', source: null }, { role: 'ASSISTANT', content: 'a', source: 'LOCAL_FALLBACK' }]);
  at('2026-02-01T10:00:00Z'); await repo.addMessages(c2.id, [{ role: 'USER', content: 'old', source: null }, { role: 'ASSISTANT', content: 'old', source: 'PROVIDER' }]); // outside the window
  const u = await ai.aiUsage(repo, 3, NOW);
  assert.equal(u.days, 3); assert.equal(u.answers, 4); assert.equal(u.questions, 4); assert.equal(u.students, 2); assert.equal(u.providerAnswers, 1); assert.equal(u.builtInAnswers, 3); assert.equal(u.providerAttempts, 3, 'the answer in local mode is not a provider attempt');
  assert.equal(u.fallbackAfterError, 2); assert.equal(u.fallbackRatePercent, 67); assert.deepEqual(u.failureReasons, { timeout: 1, circuit_open: 1 });
  assert.deepEqual(u.daily, [{ date: '2026-03-08', provider: 0, builtIn: 1 }, { date: '2026-03-09', provider: 0, builtIn: 1 }, { date: '2026-03-10', provider: 1, builtIn: 1 }]);
  assert.equal((await ai.aiUsage(new MemAssistantRepo(), 7, NOW)).fallbackRatePercent, null, 'no attempts, no rate'); assert.equal((await ai.aiUsage(repo, 999, NOW)).days, 30); assert.equal((await ai.aiUsage(repo, 0, NOW)).days, 1);
});
