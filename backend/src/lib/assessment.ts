// Pure assessment rules: grading for three question kinds, per-topic breakdown and skill level.
// Kinds: SINGLE (one correct option), MULTIPLE (select all that apply, partial credit with a penalty for wrong picks),
// SHORT (practical: type the exact output or command; compared ignoring case and whitespace).
export type QuestionKind = 'SINGLE' | 'MULTIPLE' | 'SHORT';

export interface AQuestion {
  id: string; kind: QuestionKind; correctIndex: number; correctIndexes?: number[]; acceptedAnswers?: string[];
  explanation?: string | null; points?: number; topic?: string | null;
}
export interface AAnswer { questionId: string; selectedIndex?: number | null; selectedIndexes?: number[] | null; text?: string | null }

export interface QuestionResult {
  questionId: string; kind: QuestionKind; correct: boolean; earned: number; points: number; topic: string;
  selectedIndex: number | null; selectedIndexes: number[]; text: string | null;
  correctIndex: number; correctIndexes: number[]; acceptedAnswers: string[]; explanation: string | null;
}
export interface TopicScore { topic: string; earned: number; total: number; percent: number }
export interface SkillLevel { level: 1 | 2 | 3 | 4 | 5; name: string }
export interface AssessmentGrade { scorePercent: number; passed: boolean; earned: number; total: number; results: QuestionResult[]; topics: TopicScore[]; weakTopics: string[]; level: SkillLevel }

export const LEVEL_NAMES = ['Novice', 'Beginner', 'Intermediate', 'Advanced', 'Expert'] as const;
// Minimum score for each level 1..5.
export const LEVEL_THRESHOLDS = [0, 40, 55, 70, 85] as const;

export function levelFromScore(percent: number): SkillLevel {
  const p = Math.max(0, Math.min(100, percent));
  let lvl = 1;
  LEVEL_THRESHOLDS.forEach((t, i) => { if (p >= t) lvl = i + 1; });
  return { level: lvl as SkillLevel['level'], name: LEVEL_NAMES[lvl - 1] };
}

// Lower-case and strip all whitespace, plus wrapping backticks, so "SELECT  *  FROM t" matches "select * from t".
export const normalizeAnswer = (s: string): string =>
  s.normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/^`+|`+$/g, '').replace(/\s+/g, '').toLowerCase();

const unique = (a: number[]) => [...new Set(a.filter((n) => Number.isInteger(n) && n >= 0))].sort((x, y) => x - y);

export function gradeQuestion(q: AQuestion, a: AAnswer | undefined): QuestionResult {
  const points = q.points ?? 1;
  const correctIndexes = q.kind === 'MULTIPLE' ? unique(q.correctIndexes ?? []) : q.kind === 'SINGLE' ? [q.correctIndex] : [];
  const acceptedAnswers = q.acceptedAnswers ?? [];
  let earned = 0, correct = false;
  const selectedIndex = Number.isInteger(a?.selectedIndex) ? (a!.selectedIndex as number) : null;
  const selectedIndexes = q.kind === 'MULTIPLE' ? unique(a?.selectedIndexes ?? []) : selectedIndex !== null ? [selectedIndex] : [];
  const text = typeof a?.text === 'string' ? a.text.slice(0, 300) : null;

  if (q.kind === 'SINGLE') { correct = selectedIndex === q.correctIndex; earned = correct ? points : 0; }
  else if (q.kind === 'MULTIPLE') {
    const right = selectedIndexes.filter((i) => correctIndexes.includes(i)).length;
    const wrong = selectedIndexes.length - right;
    correct = right === correctIndexes.length && wrong === 0 && correctIndexes.length > 0;
    earned = correctIndexes.length ? Math.max(0, (right - wrong) / correctIndexes.length) * points : 0;
  } else {
    const given = text ? normalizeAnswer(text) : '';
    correct = given.length > 0 && acceptedAnswers.some((x) => normalizeAnswer(x) === given);
    earned = correct ? points : 0;
  }
  return { questionId: q.id, kind: q.kind, correct, earned: Math.round(earned * 100) / 100, points, topic: q.topic?.trim() || 'General',
    selectedIndex, selectedIndexes, text, correctIndex: q.correctIndex, correctIndexes, acceptedAnswers, explanation: q.explanation ?? null };
}

export function gradeAssessment(questions: AQuestion[], answers: AAnswer[], passMarkPercent: number): AssessmentGrade {
  const byId = new Map(answers.map((a) => [a.questionId, a])); // last answer wins; answers to unknown questions are ignored
  const results = questions.map((q) => gradeQuestion(q, byId.get(q.id)));
  const total = results.reduce((n, r) => n + r.points, 0);
  const earned = Math.round(results.reduce((n, r) => n + r.earned, 0) * 100) / 100;
  const scorePercent = total ? Math.round((earned / total) * 100) : 0;
  const order: string[] = [], sums = new Map<string, { earned: number; total: number }>();
  for (const r of results) {
    if (!sums.has(r.topic)) { sums.set(r.topic, { earned: 0, total: 0 }); order.push(r.topic); }
    const s = sums.get(r.topic)!; s.earned += r.earned; s.total += r.points;
  }
  const topics = order.map((t) => { const s = sums.get(t)!; return { topic: t, earned: Math.round(s.earned * 100) / 100, total: s.total, percent: s.total ? Math.round((s.earned / s.total) * 100) : 0 }; });
  const weakTopics = topics.filter((t) => t.percent < 60).sort((a, b) => a.percent - b.percent).map((t) => t.topic);
  return { scorePercent, passed: scorePercent >= passMarkPercent, earned, total, results, topics, weakTopics, level: levelFromScore(scorePercent) };
}

// Hide everything a student could use to look up the answers before submitting.
export function publicQuestion<T extends { correctIndex?: unknown; correctIndexes?: unknown; acceptedAnswers?: unknown; explanation?: unknown; topic?: unknown }>(q: T) {
  const { correctIndex: _a, correctIndexes: _b, acceptedAnswers: _c, explanation: _d, topic: _e, ...rest } = q;
  void _a; void _b; void _c; void _d; void _e;
  return rest;
}
