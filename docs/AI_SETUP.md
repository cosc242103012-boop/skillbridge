# AI setup (optional, free by default)

SkillBridge's career assistant works **without any AI provider and without any cost**. By default (`AI_PROVIDER=none`) it answers with built-in guidance computed from the student's own SkillBridge data and a fixed knowledge base (`content/ai/career-knowledge.json`). Every answer is labelled "Built-in guidance" so students are never told it is an AI model when it is not.

No paid service is used or required. If you choose to connect a model, that is your decision, your account and your cost. Nothing is called until you configure it.

## How the provider layer works
The assistant talks to one interface. Each provider is an adapter that knows only its own request and response format, so changing provider means changing settings, not code. Supported values of `AI_PROVIDER`:

| Value | What it is | Key needed |
|---|---|---|
| `none` | Default. Built-in guidance only. Calls nothing. | no |
| `ollama` | Ollama on your own computer (OpenAI-style API at `http://localhost:11434/v1`). Free and private. | no |
| `openai-compatible` | Any service that speaks the OpenAI-style "chat completions" protocol. Set `AI_BASE_URL` (ending in `/v1`). Some such services have free tiers; check their terms yourself. | if the service requires one |
| `gemini` | Google's native Gemini API (a different request format). Google offers a free tier; check its current limits and terms. | yes |
| `anthropic` | Anthropic's native Messages API (Claude models). Paid, billed by Anthropic. Set `AI_MODEL` to a current model name from Anthropic's documentation. | yes |

## Settings (in `backend/.env`; restart the backend after changing them)
| Variable | Meaning |
|---|---|
| `AI_PROVIDER` | one of the values above |
| `AI_MODEL` | model name (required for every provider except `none`) |
| `AI_BASE_URL` | address of the API. Defaults exist for `ollama`, `gemini` and `anthropic`. A remote address must use `https` (plain `http` is accepted only for `localhost` / `127.0.0.1`) |
| `AI_API_KEY` | only if the provider needs one. It stays on the server and is never shown anywhere, including the admin panel |

### Option A: Ollama (free, private)
Install Ollama, run `ollama pull <a chat model>`, then `AI_PROVIDER=ollama` and `AI_MODEL=<that model>`. Keep Ollama running. Nothing leaves your machine.

### Option B: Gemini, Claude or another hosted service
`AI_PROVIDER=gemini` or `AI_PROVIDER=anthropic`, `AI_MODEL=<model name>`, `AI_API_KEY=<your key>`; or `AI_PROVIDER=openai-compatible` with `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`. Check the provider's free-tier limits and terms before relying on it. The assistant limits each student to 100 messages a day and 25 per 5 minutes to protect small quotas.

## Checking that it works
Admin dashboard, **AI assistant** panel: it shows whether a provider is connected, any configuration problem in plain words (for example "AI_MODEL is not set"), and a **Test connection** button that sends one tiny request and reports success with the response time, or a short reason for failure. It never shows the key, the address or anything the provider sent back. The test may use a little of a free quota and is limited to 6 per minute.

## When the provider fails
- A failed or slow call (20-second limit) gives the student the built-in answer immediately, labelled, with one short sentence saying why.
- After **3 failures in a row** the provider is paused for 60 seconds: students get built-in answers at once instead of waiting for a timeout each time. Then one trial call is made; a success resumes normal service. The panel shows "Paused, retry in N s".
- The reason for each fallback (timeout, network, http, bad response, paused) is stored and counted in the panel's usage section (answers by source, failure rate, reasons, day-by-day chart).

## What is sent to a provider
The student's question and the last 10 messages of that conversation, plus a data block with: skill names and levels, course titles and progress, number of certificates and applications, portfolio status, and the top suggested skills and best-matching listing titles. **Not sent:** name, email, or any contact detail. A message that suggests the student may be in crisis is never sent to a provider; it gets a fixed, careful answer. Text written by other users (listing titles, skill names) is flattened to a single line with angle brackets removed before it enters the prompt, and the model is told to treat that block as data only. The chat screen tells students whether a provider is connected and what is shared.

## Status
Provider calls were tested only against **simulated** providers (request shapes for both formats, key placement, the https rule, timeouts, malformed and blocked responses, the circuit breaker, labels and stored reasons). **No real provider (Ollama, an OpenAI-compatible service or Google) has been called from the build sandbox: BLOCKED until you try it.** The Gemini adapter follows Google's documented REST format as I know it and has never contacted Google; if it does not work for you, use `openai-compatible` and tell me what the panel reports. Test it with `MANUAL_TEST_PLAN_PHASE8.md`.

## Testing your real provider (Phase 10)
After setting `AI_PROVIDER` (and `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL`) in `backend\.env`, run `npm run ai:probe`. It sends one tiny real request and prints success with the latency, or the exact failure reason. The key is never printed. The unit tests only use a fake `fetch`, so this is the only real provider test.

## What has and has not been verified
- **Verified by automated tests with a fake network** (no real provider was contacted): the exact request each adapter builds (URL, headers, body, key placement), response parsing, refusal/empty/malformed replies, HTTP error handling without leaking the body, the https rule, timeouts, the circuit breaker, daily limits and the admin status/test actions.
- **NOT verified against a real provider**, because that needs your key and network access. Run `npm run ai:probe` from `backend` once after setting `AI_PROVIDER`, `AI_MODEL` and `AI_API_KEY`; it sends one tiny real request and prints PASS or the reason it failed.
