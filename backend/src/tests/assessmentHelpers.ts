import fs from 'node:fs';
import path from 'node:path';
import { assessmentContentSchema, type AssessmentContent } from '../lib/assessmentSchema';
import type { AAnswer } from '../lib/assessment';
import type { SkillAssessmentFull } from '../services/assessmentService';

export const ASSESSMENT_DIR = path.resolve(__dirname, '../../../content/assessment-data');
export const ASSESSMENT_SLUGS = ['web-fundamentals', 'javascript-fundamentals', 'python-fundamentals', 'sql-and-databases', 'backend-api-security', 'java-fundamentals', 'ui-ux-fundamentals', 'digital-marketing-fundamentals'];
export const loadAssessment = (slug: string): AssessmentContent => assessmentContentSchema.parse(JSON.parse(fs.readFileSync(path.join(ASSESSMENT_DIR, `${slug}.json`), 'utf8')));

export const toFull = (a: AssessmentContent, id = `as-${a.slug}`): SkillAssessmentFull => ({
  id, slug: a.slug, title: a.title, description: a.description, skill: a.skill, estimatedMinutes: a.estimatedMinutes, passMarkPercent: a.passMarkPercent, relatedCourseSlug: a.relatedCourseSlug, questionCount: a.questions.length,
  questions: a.questions.map((q, i) => ({ id: `${id}-q${i}`, kind: q.kind, prompt: q.prompt, options: q.options, codeSnippet: q.code, correctIndex: q.correctIndex, correctIndexes: q.correctIndexes, acceptedAnswers: q.acceptedAnswers, explanation: q.explanation, points: q.points, topic: q.topic })),
});

export const perfect = (a: SkillAssessmentFull): AAnswer[] => a.questions.map((q) =>
  q.kind === 'SINGLE' ? { questionId: q.id, selectedIndex: q.correctIndex } : q.kind === 'MULTIPLE' ? { questionId: q.id, selectedIndexes: q.correctIndexes } : { questionId: q.id, text: (q.acceptedAnswers ?? [])[0] });
export const allWrong = (a: SkillAssessmentFull): AAnswer[] => a.questions.map((q) =>
  q.kind === 'SINGLE' ? { questionId: q.id, selectedIndex: (q.correctIndex + 1) % q.options.length } : q.kind === 'MULTIPLE' ? { questionId: q.id, selectedIndexes: [q.options.findIndex((_, i) => !(q.correctIndexes ?? []).includes(i))] } : { questionId: q.id, text: 'zzz-wrong' });
