export type Difficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export const levelLabel = (d: Difficulty | string) => d.charAt(0) + d.slice(1).toLowerCase();

export interface CatalogCourse { id: string; slug: string; title: string; summary: string; category: string; difficulty: Difficulty; estimatedHours: number; coverImageUrl: string | null; badge: string | null; modules: number; lessons: number; learners: number; enrollment: string | null }
export interface StageProgress { moduleId: string; title: string; total: number; done: number; percent: number; status: 'not-started' | 'in-progress' | 'complete'; quizPassed: boolean | null }
export interface Progress { totalLessons: number; doneLessons: number; percent: number; stages: StageProgress[]; requirements: { lessonsRemaining: number; quizzesRemaining: number; finalProjectPending: boolean }; complete: boolean }
export interface ProjectInfo { id: string; title: string; brief: string; deliverables: string[]; isFinal: boolean }

export interface CourseDetailRes {
  course: { id: string; slug: string; title: string; summary: string; overview: string; category: string; difficulty: Difficulty; estimatedHours: number; objectives: string[]; prerequisites: string[]; coverImageUrl: string | null; badge: string | null; passMarkPercent: number; status: string; learners: number; roadmapSummary: string | null };
  stages: { id: string; number: number; title: string; summary: string | null; lessons: { id: string; title: string; estimatedMinutes: number; type: string }[]; quiz: { id: string; title: string } | null }[];
  finalExam: { id: string; title: string } | null; projects: ProjectInfo[]; resources: { id: string; title: string; url: string; kind: string }[];
  me: { enrolled: boolean; status: string | null; progress: Progress | null; nextLessonId: string | null } | null;
}

export interface QuizRef { id: string; title: string; questions: number; passMarkPercent: number; passed: boolean; bestScore: number | null }
export interface Outline {
  course: { slug: string; title: string }; status: 'ACTIVE' | 'COMPLETED' | 'DROPPED'; progress: Progress | null; nextLessonId: string | null;
  modules: { id: string; number: number; title: string; summary: string | null; status: string; lessons: { id: string; title: string; estimatedMinutes: number; type: string; completed: boolean }[]; quiz: QuizRef | null }[];
  finalExam: QuizRef | null; projects: (ProjectInfo & { submitted: boolean })[];
}
export interface LearnCtx { outline: Outline; reload: () => Promise<void> }

export type Inline = { t: 'text' | 'bold' | 'code' | 'link'; text: string; href?: string };
export type Block =
  | { type: 'heading'; level: 2 | 3 | 4; text: string } | { type: 'paragraph'; inline: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] } | { type: 'code'; language: string; code: string }
  | { type: 'callout'; kind: 'tip' | 'note' | 'warning'; inline: Inline[] };

export interface LessonRes {
  lesson: { id: string; title: string; type: string; estimatedMinutes: number; blocks: Block[]; codeExamples: { language: string; title: string; code: string }[]; imageUrls: string[]; videoUrl: string | null; exercises: { id: string; prompt: string; starterCode: string | null; solutionNote: string | null }[] };
  module: { id: string; title: string }; course: { slug: string; title: string }; completed: boolean;
  prev: { id: string; title: string } | null; next: { id: string; title: string } | null;
}
export interface QuizRes { quiz: { id: string; title: string; description: string | null; passMarkPercent: number; isFinalExam: boolean; questions: { id: string; prompt: string; options: string[] }[] }; course: { slug: string; title: string } | null; attempts: { id: string; scorePercent: number; passed: boolean; attemptedAt: string }[] }
export interface QuizResult { answersHidden?: boolean; attemptId: string; grade: { scorePercent: number; passed: boolean; earned: number; total: number; results: { questionId: string; selectedIndex: number | null; correct: boolean; correctIndex: number; explanation: string | null }[] }; passMarkPercent: number; status: string | null; progress: Progress | null; nextLessonId: string | null }

// ───── Phase 5: skill assessments and certificates ─────
export interface SkillSummary { skill: string; level: number; levelName: string; scorePercent: number | null }
export interface AssessmentListItem { id: string; slug: string; title: string; description: string | null; skill: string; estimatedMinutes: number; passMarkPercent: number; relatedCourseSlug: string | null; questionCount: number; attempts: number; bestScore: number | null; bestLevel: { level: number; name: string } | null; passed: boolean; lastAttemptAt: string | null }
export interface AssessmentList { assessments: AssessmentListItem[]; skills: SkillSummary[] }
export interface HistoryRow { id: string; assessmentId: string; assessmentSlug: string | null; title: string; kind: 'skill' | 'stage-quiz' | 'final-exam'; courseSlug: string | null; courseTitle: string | null; scorePercent: number; passed: boolean; skillLevel: number | null; attemptedAt: string }
export interface TakeQuestion { id: string; kind: 'SINGLE' | 'MULTIPLE' | 'SHORT'; prompt: string; options: string[]; codeSnippet: string | null; points: number }
export interface TakeRes { assessment: { id: string; slug: string; title: string; description: string | null; skill: string; estimatedMinutes: number; passMarkPercent: number; relatedCourseSlug: string | null; questionCount: number }; questions: TakeQuestion[]; attempts: HistoryRow[] }
export interface QuestionResultView { questionId: string; kind: 'SINGLE' | 'MULTIPLE' | 'SHORT'; correct: boolean; earned: number; points: number; topic: string; selectedIndex: number | null; selectedIndexes: number[]; text: string | null; correctIndex: number; correctIndexes: number[]; acceptedAnswers: string[]; explanation: string | null }
export interface SkillResult {
  attemptId: string; attemptedAt: string; passMarkPercent: number; previousBest: number | null; improved: boolean; recommendedCourseSlug: string | null;
  grade: { scorePercent: number; passed: boolean; earned: number; total: number; results: QuestionResultView[]; topics: { topic: string; earned: number; total: number; percent: number }[]; weakTopics: string[]; level: { level: number; name: string } };
  skill: { skill: string; level: number; levelName: string; scorePercent: number };
}
export interface CertView { certificateNo: string; studentName: string; courseTitle: string; issuedAt: string; completedAt: string | null; courseHours: number | null; finalScorePercent: number | null; revoked?: boolean }
export interface CertListItem extends CertView { id: string; courseSlug: string | null }
// One member per status literal, so every TypeScript version can narrow on `status` (a union-valued discriminant is not reliably narrowed).
export type VerifyRes = { status: 'invalid-format' } | { status: 'not-found' } | { status: 'valid' | 'revoked'; certificate: CertView & { revokedAt: string | null } };
