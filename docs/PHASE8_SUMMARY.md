# Phase 8 Summary: provider-independent AI layer, labelled fallback, and the assessment editor

## Scope, from the plan
The plan's single Phase 8 row: **"AI assistant with provider-independent layer and labelled local fallback."** All three sheets of the plan were read (Environment Limits, Design Direction, Phases). The only other Phase 8-relevant cell is the home-page strip that names the AI Career Assistant. Phases 9-10 (polish, test scripts, README, Windows setup guide) were not started.

## Provider-independent layer
- **One interface, adapters behind it.** The service calls `callProvider(config, messages)`; each provider is an adapter that knows only its own request and response shape. Supported ids: `none` (default, built-in guidance), `ollama`, `openai-compatible`, `gemini`. Adding a provider means adding one adapter to the registry.
- **Two different wire formats ship,** so the layer is not shaped around one vendor: OpenAI-style chat completions (Ollama's `/v1` endpoint and many compatible services) and Google's native Gemini API (system text, "model" turns, key in a header, answer in `candidates[].content.parts[]`). A test runs the same service code through both.
- **Safe by construction:** nothing is called unless configured; a remote address must use https; keys are sent only in headers, never in URLs, and never appear in any output (admin status, connection test, errors); provider response bodies are never copied into errors.
- **Circuit breaker:** after 3 failures in a row the provider is skipped for 60 seconds, so students get an immediate built-in answer instead of waiting for a timeout each time; then one trial call is allowed. A success closes it.

## Labelled local fallback
- Every assistant message stores where it came from (`PROVIDER` or `LOCAL_FALLBACK`), and when a provider was configured but not used, **why** (`timeout`, `network`, `http`, `bad_response`, `circuit_open`).
- Students see a badge on each answer ("AI answer" or "Built-in guidance") and, after a fallback, one short plain-language sentence (for example "The AI provider is paused for a minute after several failures, so this is built-in guidance."). The chat banner says which mode is active and shows when the provider is paused.
- Crisis messages are never sent to a provider.

## Admin AI panel (Admin dashboard, "AI assistant")
Status (mode, model, configuration problem in plain words, breaker state), the list of supported providers, a **Test connection** button (one tiny request, rate limited, reports success with latency or a code with a fixed sentence), and **usage** for 7, 14 or 30 days: questions, students, AI versus built-in answers, provider failures and failure rate, reasons, and a day-by-day chart with an accessible text description.

## Closing a Phase 7 gap: skill-assessment editor
The plan's Phase 7 row says "content editing from the UI". Courses were editable; the 8 standalone assessments were only editable as JSON files. Admins can now create (as a draft), edit, publish, archive and delete assessments from the dashboard. Rules: the address is permanent; only content that passes the same validation as the JSON import can be published; editing keeps existing question ids (so a student mid-attempt is not disturbed) and removes only questions you delete; past attempts keep their own stored results; an assessment that students have attempted is archived, not deleted; server errors appear next to the exact question and field.

## Also changed
The five linked tiles in the home-page feature strip (AI Career Assistant, Skill Assessments, Learning Roadmap, Portfolio Builder, Job & Internship) now lead to real pages; logged-out visitors are sent to log in first. "Community" stays unlinked because it is not one of the 28 features.

## Database change
`AiMessage.providerError` (optional text). Safe on existing data. Migration: `phase8_ai_provider_layer_and_assessment_editor`. The seed is unchanged and never overwrites assessments you edit in the UI (it only adds missing ones).

## API added
`GET /api/admin/ai/status`, `POST /api/admin/ai/test`, `GET /api/admin/ai/usage`; `GET|POST /api/admin/assessments`, `GET|PUT|DELETE /api/admin/assessments/:id`, `PATCH /api/admin/assessments/:id/status`. All admin-only.

## Not in this phase
Streaming answers, a stored circuit-breaker state across restarts, plan phases 9-10.
