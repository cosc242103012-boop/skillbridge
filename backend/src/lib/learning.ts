// Pure learning rules: progress, resume point, course-completion requirements, quiz grading, and admin change planning.

export interface OutlineLesson { id: string; title: string; position: number }
export interface OutlineModule { id: string; title: string; position: number; lessons: OutlineLesson[]; quizIds: string[] }
export interface CourseOutline { modules: OutlineModule[]; finalExamIds: string[]; projects: { id: string; isFinal: boolean }[] }
export interface ProgressSets { completedLessonIds: Set<string>; passedAssessmentIds: Set<string>; submittedProjectIds: Set<string> }

const byPos = <T extends { position: number }>(a: T[]) => [...a].sort((x, y) => x.position - y.position);

export function orderedLessons(o: CourseOutline): OutlineLesson[] {
  return byPos(o.modules).flatMap((m) => byPos(m.lessons));
}

export interface StageProgress { moduleId: string; title: string; total: number; done: number; percent: number; status: 'not-started' | 'in-progress' | 'complete'; quizPassed: boolean | null }

const pct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);

export function computeProgress(o: CourseOutline, p: ProgressSets) {
  const lessons = orderedLessons(o);
  const done = lessons.filter((l) => p.completedLessonIds.has(l.id)).length;
  const stages: StageProgress[] = byPos(o.modules).map((m) => {
    const d = m.lessons.filter((l) => p.completedLessonIds.has(l.id)).length;
    const quizPassed = m.quizIds.length ? m.quizIds.every((id) => p.passedAssessmentIds.has(id)) : null;
    const complete = d === m.lessons.length && m.lessons.length > 0 && quizPassed !== false;
    return { moduleId: m.id, title: m.title, total: m.lessons.length, done: d, percent: pct(d, m.lessons.length), status: complete ? 'complete' : d > 0 ? 'in-progress' : 'not-started', quizPassed };
  });
  const allQuizIds = [...o.modules.flatMap((m) => m.quizIds), ...o.finalExamIds];
  const finalProject = o.projects.find((x) => x.isFinal);
  const requirements = {
    lessonsRemaining: lessons.length - done,
    quizzesRemaining: allQuizIds.filter((id) => !p.passedAssessmentIds.has(id)).length,
    finalProjectPending: finalProject ? !p.submittedProjectIds.has(finalProject.id) : false,
  };
  const complete = lessons.length > 0 && requirements.lessonsRemaining === 0 && requirements.quizzesRemaining === 0 && !requirements.finalProjectPending;
  return { totalLessons: lessons.length, doneLessons: done, percent: pct(done, lessons.length), stages, requirements, complete };
}

// Resume rule: continue with the first unfinished lesson after the last lesson the student touched;
// if everything after it is done, fall back to the first unfinished lesson overall; null when all lessons are done.
export function nextLesson(o: CourseOutline, completed: Set<string>, lastLessonId?: string | null): OutlineLesson | null {
  const all = orderedLessons(o);
  const from = lastLessonId ? all.findIndex((l) => l.id === lastLessonId) + 1 : 0;
  return all.slice(from).find((l) => !completed.has(l.id)) ?? all.find((l) => !completed.has(l.id)) ?? null;
}

export function neighbours(o: CourseOutline, lessonId: string) {
  const all = orderedLessons(o); const i = all.findIndex((l) => l.id === lessonId);
  return { prev: i > 0 ? all[i - 1] : null, next: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
}

export interface GradeQuestion { id: string; correctIndex: number; explanation?: string | null; points?: number }
export interface GradeResult {
  scorePercent: number; passed: boolean; earned: number; total: number;
  results: { questionId: string; selectedIndex: number | null; correct: boolean; correctIndex: number; explanation: string | null }[];
}

export function gradeQuiz(questions: GradeQuestion[], answers: { questionId: string; selectedIndex: number }[], passMarkPercent: number): GradeResult {
  const chosen = new Map(answers.map((a) => [a.questionId, a.selectedIndex])); // last answer wins; unknown question ids are ignored
  let earned = 0, total = 0;
  const results = questions.map((q) => {
    const pts = q.points ?? 1; total += pts;
    const sel = chosen.get(q.id);
    const selectedIndex = Number.isInteger(sel) ? (sel as number) : null;
    const correct = selectedIndex === q.correctIndex;
    if (correct) earned += pts;
    return { questionId: q.id, selectedIndex, correct, correctIndex: q.correctIndex, explanation: q.explanation ?? null };
  });
  const scorePercent = total ? Math.round((earned / total) * 100) : 0;
  return { scorePercent, passed: scorePercent >= passMarkPercent, earned, total, results };
}

// Admin saves send the full list; ids the client invents or repeats are treated as new rows, never trusted.
export function planChanges<T extends { id?: string }>(existingIds: string[], incoming: T[]) {
  const known = new Set(existingIds), seen = new Set<string>();
  const toCreate: T[] = [], toUpdate: (T & { id: string })[] = [];
  for (const item of incoming) {
    if (item.id && known.has(item.id) && !seen.has(item.id)) { seen.add(item.id); toUpdate.push(item as T & { id: string }); }
    else toCreate.push({ ...item, id: undefined });
  }
  return { toCreate, toUpdate, toDelete: existingIds.filter((id) => !seen.has(id)) };
}
