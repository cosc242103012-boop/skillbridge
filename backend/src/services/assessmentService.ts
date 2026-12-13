// Standalone skill assessments: list, take, grade, save attempts and update the student's skill level.
// Independent of Express/Prisma so the rules can be tested with an in-memory repository.
import { AppError } from '../lib/errors';
import { gradeAssessment, levelFromScore, publicQuestion, type AAnswer, type AQuestion, type AssessmentGrade } from '../lib/assessment';

export interface SkillAssessmentSummary { id: string; slug: string; title: string; description: string | null; skill: string; estimatedMinutes: number; passMarkPercent: number; relatedCourseSlug: string | null; questionCount: number }
export interface SkillQuestion extends AQuestion { prompt: string; options: string[]; codeSnippet: string | null }
export interface SkillAssessmentFull extends SkillAssessmentSummary { questions: SkillQuestion[] }
export interface AttemptRow {
  id: string; assessmentId: string; assessmentSlug: string | null; title: string; kind: 'skill' | 'stage-quiz' | 'final-exam';
  courseSlug: string | null; courseTitle: string | null; scorePercent: number; passed: boolean; skillLevel: number | null; attemptedAt: Date;
}
export interface SkillRow { skill: string; level: number; scorePercent: number | null }

export interface AssessmentRepo {
  listPublished(): Promise<SkillAssessmentSummary[]>;
  findBySlug(slug: string): Promise<SkillAssessmentFull | null>; // published only
  listAttempts(userId: string, opts?: { assessmentId?: string; limit?: number }): Promise<AttemptRow[]>;
  saveAttempt(a: { userId: string; assessmentId: string; answers: unknown; scorePercent: number; passed: boolean; details: unknown; skillLevel: number }): Promise<{ id: string; attemptedAt: Date }>;
  getSkill(userId: string, skill: string): Promise<SkillRow | null>;
  listSkills(userId: string): Promise<SkillRow[]>;
  saveSkill(userId: string, skill: string, level: number, scorePercent: number): Promise<void>;
  notify(userId: string, n: { type: 'ASSESSMENT'; title: string; body: string; link: string }): Promise<void>;
}

const levelOf = (score: number) => levelFromScore(score);

export async function listAssessments(repo: AssessmentRepo, userId: string) {
  const [items, attempts, skills] = await Promise.all([repo.listPublished(), repo.listAttempts(userId, { limit: 500 }), repo.listSkills(userId)]);
  return {
    assessments: items.map((a) => {
      const mine = attempts.filter((t) => t.assessmentId === a.id);
      const best = mine.length ? Math.max(...mine.map((t) => t.scorePercent)) : null;
      return { ...a, attempts: mine.length, bestScore: best, bestLevel: best === null ? null : levelOf(best), passed: mine.some((t) => t.passed), lastAttemptAt: mine[0]?.attemptedAt ?? null };
    }),
    skills: skills.map((s) => ({ ...s, levelName: levelOf(s.scorePercent ?? 0).name })),
  };
}

export async function getAssessmentForTaking(repo: AssessmentRepo, userId: string, slug: string) {
  const a = await repo.findBySlug(slug);
  if (!a) throw new AppError(404, 'Assessment not found.');
  const attempts = await repo.listAttempts(userId, { assessmentId: a.id, limit: 5 });
  const { questions, ...summary } = a;
  return { assessment: summary, questions: questions.map((q) => publicQuestion(q)), attempts };
}

// Clean up what the browser sent: only known question ids, sane indexes, short text.
function cleanAnswers(raw: AAnswer[], valid: Set<string>): AAnswer[] {
  return raw.filter((a) => valid.has(a.questionId)).map((a) => ({
    questionId: a.questionId,
    selectedIndex: Number.isInteger(a.selectedIndex) ? (a.selectedIndex as number) : null,
    selectedIndexes: Array.isArray(a.selectedIndexes) ? a.selectedIndexes.filter(Number.isInteger).slice(0, 10) : [],
    text: typeof a.text === 'string' ? a.text.slice(0, 300) : null,
  }));
}

export async function submitAssessment(repo: AssessmentRepo, userId: string, slug: string, rawAnswers: AAnswer[]) {
  const a = await repo.findBySlug(slug);
  if (!a) throw new AppError(404, 'Assessment not found.');
  const answers = cleanAnswers(rawAnswers, new Set(a.questions.map((q) => q.id)));
  const grade: AssessmentGrade = gradeAssessment(a.questions, answers, a.passMarkPercent);

  const [existing, before] = await Promise.all([repo.getSkill(userId, a.skill), repo.listAttempts(userId, { assessmentId: a.id, limit: 500 })]);
  const previousBest = existing?.scorePercent ?? null;
  const best = Math.max(previousBest ?? 0, grade.scorePercent);
  const level = levelOf(best);

  const saved = await repo.saveAttempt({
    userId, assessmentId: a.id, answers, scorePercent: grade.scorePercent, passed: grade.passed, skillLevel: grade.level.level,
    details: { results: grade.results.map((r) => ({ questionId: r.questionId, kind: r.kind, correct: r.correct, earned: r.earned, points: r.points, topic: r.topic })), topics: grade.topics },
  });
  // The skill level always reflects the student's best score for that skill, so a bad retake never lowers it.
  await repo.saveSkill(userId, a.skill, level.level, best);
  if (grade.passed && !before.some((t) => t.passed)) {
    await repo.notify(userId, { type: 'ASSESSMENT', title: `You passed ${a.title}`, body: `Score ${grade.scorePercent}%. Your ${a.skill} level is ${level.name}.`, link: '/assessments' });
  }
  return {
    attemptId: saved.id, attemptedAt: saved.attemptedAt, grade, passMarkPercent: a.passMarkPercent,
    skill: { skill: a.skill, level: level.level, levelName: level.name, scorePercent: best }, previousBest, improved: previousBest === null || best > previousBest,
    // A rule-based hint: suggest the related course when the level is still below Advanced.
    recommendedCourseSlug: level.level < 4 ? a.relatedCourseSlug : null,
  };
}

export async function attemptHistory(repo: AssessmentRepo, userId: string, limit = 100) {
  return repo.listAttempts(userId, { limit: Math.max(1, Math.min(limit, 500)) });
}
