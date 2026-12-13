// npm run ai:probe   Sends ONE tiny real request to the AI provider configured in backend/.env and reports success, latency or the exact failure.
// This is the real provider test; the unit tests only use a fake fetch. Needs network and your key. The key is never printed.
import { env } from '../src/config/env';
import { providerConfigured, testProvider, CODE_REASON } from '../src/lib/aiProvider';
async function main() {
  const cfg = { provider: env.AI_PROVIDER, baseUrl: env.AI_BASE_URL, apiKey: env.AI_API_KEY, model: env.AI_MODEL };
  console.log(`provider=${cfg.provider} model=${cfg.model ?? '(default)'} baseUrl=${cfg.baseUrl ?? '(default)'} key=${cfg.apiKey ? 'set' : 'not set'}`);
  if (!providerConfigured(cfg)) { console.log('Not configured: set AI_PROVIDER (and AI_API_KEY / AI_BASE_URL / AI_MODEL as needed) in backend/.env. See docs/AI_SETUP.md.'); process.exit(2); }
  const r = await testProvider(cfg);
  if (r.ok) { console.log(`OK in ${r.latencyMs} ms. Sample reply: ${r.sample}`); return; }
  console.log(`FAILED (${r.code}) after ${r.latencyMs} ms: ${r.reason}\n${CODE_REASON[r.code]}`); process.exit(1);
}
main();
