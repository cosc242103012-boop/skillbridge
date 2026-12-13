// Imports a skill assessment (from content/assessment-data/*.json) into the database.
import { prisma } from '../lib/prisma';
import type { AssessmentContent } from '../lib/assessmentSchema';

export async function importAssessment(a: AssessmentContent): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const row = await tx.assessment.create({
      data: { slug: a.slug, title: a.title, description: a.description, skillArea: a.skill, estimatedMinutes: a.estimatedMinutes, passMarkPercent: a.passMarkPercent, relatedCourseSlug: a.relatedCourseSlug, status: a.status, courseId: null, moduleId: null, isFinalExam: false },
    });
    await tx.quizQuestion.createMany({ data: a.questions.map((q, i) => ({
      assessmentId: row.id, position: i + 1, kind: q.kind, prompt: q.prompt, codeSnippet: q.code, topic: q.topic, options: q.options, correctIndex: q.correctIndex,
      correctIndexes: q.correctIndexes, acceptedAnswers: q.acceptedAnswers, explanation: q.explanation, points: q.points })) });
    return row.id;
  }, { timeout: 30_000 });
}
