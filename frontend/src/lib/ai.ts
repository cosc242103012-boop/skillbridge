export interface Improvement { id: string; title: string; from: number; to: number }
export interface Recommendation { skill: string; score: number; priority: 'high' | 'medium' | 'low'; reasons: string[]; openListings: number; improves: Improvement[]; courses: string[]; assessments: string[]; practice: string | null }
export interface Strengthen { skill: string; level: number; openListings: number; reason: string; assessments: string[] }
export interface RoleFit { key: string; title: string; coverage: number; have: string[]; missingCore: string[] }
export interface RecResult {
  basis: { openListings: number; targetRole: { key: string; title: string } | null; inferredRole: { key: string; title: string } | null };
  recommendations: Recommendation[]; strengthen: Strengthen[]; roleFit: RoleFit[]; notes: string[]; roles: { key: string; title: string }[]; courseTitles: Record<string, string>; skills: number;
}
export interface AiAction { label: string; href: string }
export type AiSource = 'LOCAL_FALLBACK' | 'PROVIDER' | null;
export interface ChatMessage { id: string; role: 'USER' | 'ASSISTANT'; content: string; source: AiSource; actions?: AiAction[]; note?: string }
export interface AiStatus { mode: 'provider' | 'local'; provider: string | null; model: string | null; temporarilyUnavailable: boolean; note: string }

/** What a student is told when a built-in answer was used although a provider is configured. Short and free of technical detail. */
export function providerNote(code: string | null | undefined): string | undefined {
  if (!code) return undefined;
  if (code === 'circuit_open') return 'The AI provider is paused for a minute after several failures, so this is built-in guidance.';
  if (code === 'timeout') return 'The AI provider took too long to answer, so this is built-in guidance.';
  return 'The AI provider could not answer, so this is built-in guidance.';
}

// ───── administrator view of the AI configuration (never contains the key or the provider address) ─────
export interface AiAdminStatus {
  mode: 'provider' | 'local'; activeProvider: string; model: string | null; configurationProblem: string | null;
  breaker: { state: 'closed' | 'open' | 'half-open'; consecutiveFailures: number; retryInSeconds: number } | null;
  supportedProviders: { id: string; label: string; keyRequired: boolean; note: string }[];
}
export type AiTestResult = { ok: true; latencyMs: number; sample: string } | { ok: false; latencyMs: number; code: string; reason: string };
export interface AiUsage {
  days: number; students: number; questions: number; answers: number; providerAnswers: number; builtInAnswers: number; providerAttempts: number; fallbackAfterError: number;
  fallbackRatePercent: number | null; failureReasons: Record<string, number>; daily: { date: string; provider: number; builtIn: number }[];
}

/** Only same-site paths become links: an assistant answer can never point a student to another website through an action button. */
export const internalHref = (h: string): string | null => (/^\/(?!\/)[\w\-./?=&#%]*$/.test(h) ? h : null);
export const PRIORITY_LABEL = { high: 'High priority', medium: 'Medium priority', low: 'Worth learning' } as const;
export const SUGGESTED_PROMPTS = ['What should I learn next?', 'How do I become a frontend developer?', 'Which jobs fit me?', 'How can I improve my portfolio?', 'Give me interview tips', 'How is my progress?'] as const;
