import test from 'node:test';
import assert from 'node:assert/strict';
import { completeLesson, courseProgress, enroll, submitProject, submitQuiz, uncompleteLesson } from '../services/learningService';
import { contentRepo } from './contentRepo';
import { load, PATHS } from './contentHelpers';

const rightAnswers = (id: string, count: number, correct: number[]) => correct.map((c, i) => ({ questionId: `${id}-${i}`, selectedIndex: c })).slice(0, count);

for (const slug of PATHS) {
  test(`${slug}: enroll, finish every lesson and quiz, submit the final project, reach COMPLETED, and resume correctly`, async () => {
    const c = load(slug); const { repo, lessons, quizzes, outline } = contentRepo(c);
    const e = await enroll(repo, 'u1', slug);
    assert.equal(e.enrollment.status, 'ACTIVE'); assert.equal(e.progress.totalLessons, lessons.length); assert.equal(e.next?.id, lessons[0]);

    // do the first two lessons, then "leave": resume must point at the third
    await completeLesson(repo, 'u1', lessons[0]); const mid = await completeLesson(repo, 'u1', lessons[1]);
    assert.equal(mid.next?.id, lessons[2]); assert.equal((await courseProgress(repo, 'u1', slug)).next?.id, lessons[2]);
    assert.equal(mid.progress.percent, Math.round((2 / lessons.length) * 100));

    for (const id of lessons.slice(2)) await completeLesson(repo, 'u1', id);
    let r = await courseProgress(repo, 'u1', slug);
    assert.equal(r.progress?.percent, 100); assert.notEqual(r.enrollment?.status, 'COMPLETED', 'lessons alone are not enough');
    assert.equal(r.next, null);

    // a failing attempt (everything wrong) does not count; a perfect one does
    const [qid, q] = [...quizzes.entries()][0];
    const wrong = q.questions.map((x) => ({ questionId: x.id, selectedIndex: (x.correctIndex + 1) % 2 === x.correctIndex ? 0 : x.correctIndex + 1 }));
    assert.equal((await submitQuiz(repo, 'u1', qid, wrong)).grade.passed, false);
    for (const [id, quiz] of quizzes) {
      const out = await submitQuiz(repo, 'u1', id, quiz.questions.map((x) => ({ questionId: x.id, selectedIndex: x.correctIndex })));
      assert.equal(out.grade.scorePercent, 100); assert.equal(out.grade.passed, true);
    }
    r = await courseProgress(repo, 'u1', slug);
    assert.equal(r.progress?.requirements.quizzesRemaining, 0);
    assert.notEqual(r.enrollment?.status, 'COMPLETED', 'the final project is still outstanding');

    const finalProject = outline.projects.find((p) => p.isFinal)!;
    const done = await submitProject(repo, 'u1', finalProject.id, { url: 'https://example.com/work' });
    assert.equal(done.enrollment.status, 'COMPLETED'); assert.ok(done.progress.complete); assert.ok(done.enrollment.completedAt);

    // undoing a lesson reverts completion; redoing restores it
    const undone = await uncompleteLesson(repo, 'u1', lessons[3]);
    assert.equal(undone.enrollment.status, 'ACTIVE'); assert.equal(undone.next?.id, lessons[3]);
    assert.equal((await completeLesson(repo, 'u1', lessons[3])).enrollment.status, 'COMPLETED');
  });
}
void rightAnswers;
