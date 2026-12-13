// Provider-independent chat layer. The assistant talks to ONE interface; each provider is an adapter that knows only its own wire format.
// Three different wire formats ship today (OpenAI-style chat completions, Google's native Gemini API and Anthropic's native Messages API), so the interface is proven not to be
// shaped around a single vendor. Adding a provider means adding one adapter to ADAPTERS. Nothing is called unless AI_PROVIDER is configured,
// and nothing here is paid by default: the choice and the account are the owner's.
export interface AiConfig { provider: string; baseUrl?: string; apiKey?: string; model?: string }
export interface ChatMsg { role: 'system' | 'user' | 'assistant'; content: string }
export type ProviderErrorCode = 'not_configured' | 'insecure_url' | 'timeout' | 'network' | 'http' | 'bad_response' | 'circuit_open';
export class ProviderError extends Error { constructor(public code: ProviderErrorCode, message: string) { super(message); } }

type ResolveFail = ProviderErrorCode | 'model_missing' | 'unknown_provider' | 'key_missing';
type Resolved = { ok: true; url: string; model: string; apiKey?: string } | { ok: false; reason: ResolveFail };
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

interface Built { headers: Record<string, string>; body: unknown }
interface Adapter {
  id: string; label: string; keyRequired: boolean; defaultBaseUrl: string | null; note: string;
  endpoint(base: string, model: string): string;                       // final URL for one completion
  build(model: string, apiKey: string | undefined, messages: ChatMsg[], maxTokens: number): Built;
  extract(json: unknown): unknown;                                      // the answer text, or anything non-string when absent
}

// OpenAI-style chat completions: spoken by Ollama (its /v1 endpoint) and by many hosted providers, some with free tiers.
const openaiChat = (id: string, label: string, defaultBaseUrl: string | null, note: string): Adapter => ({
  id, label, keyRequired: false, defaultBaseUrl, note,
  endpoint: (base) => `${base}/chat/completions`,
  build: (model, apiKey, messages, maxTokens) => ({ headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) }, body: { model, messages, temperature: 0.4, max_tokens: maxTokens, stream: false } }),
  extract: (json) => (json as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content,
});

// Google Gemini's native REST API (a different shape: system text and "model" turns, key in a header, answer in candidates[].content.parts[]).
const gemini: Adapter = {
  id: 'gemini', label: 'Google Gemini (native API)', keyRequired: true, defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta', note: 'Needs your own API key. Google offers a free tier; check its current limits and terms.',
  endpoint: (base, model) => `${base}/models/${encodeURIComponent(model)}:generateContent`,
  build(_model, apiKey, messages, maxTokens) {
    const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    for (const m of messages) {
      if (m.role === 'system') continue;
      const role = m.role === 'assistant' ? 'model' : 'user'; const last = contents[contents.length - 1];
      if (last && last.role === role) last.parts.push({ text: m.content }); else contents.push({ role, parts: [{ text: m.content }] }); // consecutive turns of one role are merged
    }
    return { headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey ?? '' }, body: { ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), contents, generationConfig: { temperature: 0.4, maxOutputTokens: maxTokens } } };
  },
  extract: (json) => {
    const j = json as { candidates?: { content?: { parts?: { text?: unknown }[] } }[] };
    const parts = j?.candidates?.[0]?.content?.parts; // a blocked or empty candidate has no parts: reported as a bad response
    return Array.isArray(parts) && parts.every((p) => typeof p?.text === 'string') && parts.length ? parts.map((p) => p.text as string).join('') : undefined;
  },
};

// Anthropic's native Messages API: key in x-api-key, a required anthropic-version header, `system` as its own field, strictly user/assistant turns
// (consecutive turns of one role are merged, and the first turn must be the user's), answer in content[] blocks of type "text".
const anthropic: Adapter = {
  id: 'anthropic', label: 'Anthropic Claude (native API)', keyRequired: true, defaultBaseUrl: 'https://api.anthropic.com/v1', note: 'Needs your own API key (paid, billed by Anthropic). Set AI_MODEL to a current model name from Anthropic\'s documentation.',
  endpoint: (base) => `${base}/messages`,
  build(model, apiKey, messages, maxTokens) {
    const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const turns: { role: 'user' | 'assistant'; content: string }[] = [];
    for (const m of messages) {
      if (m.role === 'system') continue;
      const last = turns[turns.length - 1];
      if (last && last.role === m.role) last.content += '\n\n' + m.content; else turns.push({ role: m.role, content: m.content });
    }
    while (turns.length && turns[0].role === 'assistant') turns.shift(); // the API requires the first turn to be the user's
    return { headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey ?? '', 'anthropic-version': '2023-06-01' }, body: { model, max_tokens: maxTokens, temperature: 0.4, ...(system ? { system } : {}), messages: turns } };
  },
  extract: (json) => {
    const blocks = (json as { content?: { type?: unknown; text?: unknown }[] })?.content;
    if (!Array.isArray(blocks)) return undefined;
    const texts = blocks.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text as string);
    return texts.length ? texts.join('') : undefined; // a refusal or tool-only reply has no text block: reported as a bad response
  },
};

export const ADAPTERS: Record<string, Adapter> = {
  ollama: openaiChat('ollama', 'Ollama on your own computer', 'http://localhost:11434/v1', 'Free and private. Install Ollama, pull a chat model, set AI_MODEL.'),
  'openai-compatible': openaiChat('openai-compatible', 'Any OpenAI-compatible API', null, 'Set AI_BASE_URL (ending in /v1), AI_MODEL and, if required, AI_API_KEY. Some providers have free tiers; check their terms.'),
  gemini,
  anthropic,
};
/** What the admin panel shows: every provider this build can talk to. */
export const SUPPORTED_PROVIDERS = [{ id: 'none', label: 'None (built-in guidance)', keyRequired: false, note: 'The default. Free. Answers are built-in guidance computed from the student data.' }, ...Object.values(ADAPTERS).map(({ id, label, keyRequired, note }) => ({ id, label, keyRequired, note }))];

export function resolveProvider(cfg: AiConfig): Resolved {
  const provider = (cfg.provider || 'none').toLowerCase();
  if (provider === 'none') return { ok: false, reason: 'not_configured' };
  const a = ADAPTERS[provider];
  if (!a) return { ok: false, reason: 'unknown_provider' };
  const base = (cfg.baseUrl?.trim() || a.defaultBaseUrl || '').replace(/\/+$/, '');
  if (!base) return { ok: false, reason: 'not_configured' };
  if (!cfg.model?.trim()) return { ok: false, reason: 'model_missing' };
  if (a.keyRequired && !cfg.apiKey?.trim()) return { ok: false, reason: 'key_missing' };
  let u: URL; try { u = new URL(base); } catch { return { ok: false, reason: 'not_configured' }; }
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && LOCAL_HOSTS.has(u.hostname))) return { ok: false, reason: 'insecure_url' }; // never send student data over plain http to a remote host
  return { ok: true, url: a.endpoint(base, cfg.model.trim()), model: cfg.model.trim(), apiKey: cfg.apiKey?.trim() || undefined };
}
export const providerConfigured = (cfg: AiConfig): boolean => resolveProvider(cfg).ok;

/** Plain text only: control characters removed, length capped at a sentence boundary where possible. */
export function cleanReply(raw: unknown, max = 1500): string {
  if (typeof raw !== 'string') throw new ProviderError('bad_response', 'The provider returned no text.');
  let t = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!t) throw new ProviderError('bad_response', 'The provider returned an empty answer.');
  if (t.length > max) { const cut = t.slice(0, max); const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('\n')); t = (end > max * 0.6 ? cut.slice(0, end + 1) : cut.trimEnd()) + (end > max * 0.6 ? '' : '…'); }
  return t;
}

export async function callProvider(cfg: AiConfig, messages: ChatMsg[], opts: { fetchImpl?: typeof fetch; timeoutMs?: number; maxTokens?: number } = {}): Promise<string> {
  const r = resolveProvider(cfg);
  if (!r.ok) throw new ProviderError(r.reason === 'insecure_url' ? 'insecure_url' : 'not_configured', `AI provider is not usable (${r.reason}).`);
  const adapter = ADAPTERS[cfg.provider.toLowerCase()]!;
  const built = adapter.build(r.model, r.apiKey, messages, opts.maxTokens ?? 500);
  const f = opts.fetchImpl ?? fetch; const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 20_000);
  try {
    const res = await f(r.url, { method: 'POST', signal: ctl.signal, headers: built.headers, body: JSON.stringify(built.body) });
    if (!res.ok) throw new ProviderError('http', `Provider answered with HTTP ${res.status}.`); // the response body is deliberately not copied: it could echo request data
    let json: unknown;
    try { json = await res.json(); } catch { throw new ProviderError('bad_response', 'The provider returned something that is not valid JSON.'); }
    return cleanReply(adapter.extract(json));
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    if ((e as { name?: string })?.name === 'AbortError') throw new ProviderError('timeout', 'The AI provider took too long to answer.');
    throw new ProviderError('network', 'Could not reach the AI provider.');
  } finally { clearTimeout(timer); }
}

// ───────── circuit breaker ─────────
/** After `threshold` failures in a row the provider is skipped for `cooldownMs`, so students get the built-in answer at once instead of waiting for a timeout every time. After the cool-down one trial call is allowed. */
export class ProviderGate {
  private failures = 0; private openUntil = 0; private trialInFlight = false;
  constructor(private readonly threshold = 3, private readonly cooldownMs = 60_000, private readonly clock: () => number = Date.now) {}
  canCall(): boolean {
    if (this.failures < this.threshold) return true;
    if (this.clock() < this.openUntil) return false;
    if (this.trialInFlight) return false; // only one trial at a time
    this.trialInFlight = true; return true;
  }
  success(): void { this.failures = 0; this.openUntil = 0; this.trialInFlight = false; }
  failure(): void { this.failures++; this.trialInFlight = false; if (this.failures >= this.threshold) this.openUntil = this.clock() + this.cooldownMs; }
  state(): { state: 'closed' | 'open' | 'half-open'; consecutiveFailures: number; retryInSeconds: number } {
    const now = this.clock();
    if (this.failures < this.threshold) return { state: 'closed', consecutiveFailures: this.failures, retryInSeconds: 0 };
    return now < this.openUntil ? { state: 'open', consecutiveFailures: this.failures, retryInSeconds: Math.ceil((this.openUntil - now) / 1000) } : { state: 'half-open', consecutiveFailures: this.failures, retryInSeconds: 0 };
  }
}

// ───────── safe connection test (admin) ─────────
export type TestResult = { ok: true; latencyMs: number; sample: string } | { ok: false; latencyMs: number; code: ProviderErrorCode; reason: string };
/** One tiny request that proves the configuration works. Reports the failure CODE and a fixed sentence: never the key, the URL or the provider's response body. */
export async function testProvider(cfg: AiConfig, opts: { fetchImpl?: typeof fetch; now?: () => number; timeoutMs?: number } = {}): Promise<TestResult> {
  const clock = opts.now ?? Date.now; const t0 = clock();
  const r = resolveProvider(cfg);
  if (!r.ok) return { ok: false, latencyMs: 0, code: r.reason === 'insecure_url' ? 'insecure_url' : 'not_configured', reason: CONFIG_REASON[r.reason] };
  try { const text = await callProvider(cfg, [{ role: 'user', content: 'Reply with the single word: ready' }], { fetchImpl: opts.fetchImpl, timeoutMs: opts.timeoutMs ?? 10_000, maxTokens: 20 }); return { ok: true, latencyMs: clock() - t0, sample: text.slice(0, 80) }; }
  catch (e) { const code = e instanceof ProviderError ? e.code : 'network'; return { ok: false, latencyMs: clock() - t0, code, reason: CODE_REASON[code] }; }
}
const CONFIG_REASON: Record<ResolveFail, string> = {
  not_configured: 'No provider is configured (AI_PROVIDER is none, or the address is missing or invalid).', insecure_url: 'A remote AI_BASE_URL must use https.', unknown_provider: 'AI_PROVIDER is not one of the supported providers.',
  model_missing: 'AI_MODEL is not set.', key_missing: 'This provider needs AI_API_KEY.', timeout: 'Timed out.', network: 'Network error.', http: 'HTTP error.', bad_response: 'Bad response.', circuit_open: 'Provider is paused.',
};
export const CODE_REASON: Record<ProviderErrorCode, string> = {
  not_configured: CONFIG_REASON.not_configured, insecure_url: CONFIG_REASON.insecure_url, timeout: 'The provider did not answer in time.', network: 'The provider could not be reached. Check that it is running and that the address is right.',
  http: 'The provider refused the request (wrong key or model, or its free quota is used up).', bad_response: 'The provider answered, but not in the expected format.', circuit_open: 'The provider failed several times in a row and is paused for a minute; built-in guidance is used meanwhile.',
};
