// Schema for standalone skill assessments (content/assessments/*.json). Course quizzes keep using courseSchema.
import { z } from 'zod';

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens').max(80);

export const assessmentQuestionSchema = z.object({
  kind: z.enum(['SINGLE', 'MULTIPLE', 'SHORT']).default('SINGLE'),
  prompt: text(5, 600),
  code: z.string().max(2000).nullish().transform((v) => (v && v.trim() ? v : null)),
  topic: text(1, 60).nullish().transform((v) => v ?? null),
  options: z.array(text(1, 300)).max(8).default([]),
  correctIndex: z.coerce.number().int().min(0).optional(),
  correctIndexes: z.array(z.coerce.number().int().min(0)).max(8).optional(),
  acceptedAnswers: z.array(text(1, 200)).max(12).default([]),
  explanation: text(1, 800).nullish().transform((v) => v ?? null),
  points: z.coerce.number().int().min(1).max(5).default(1),
}).superRefine((q, ctx) => {
  const bad = (message: string, path: string) => ctx.addIssue({ code: 'custom', message, path: [path] });
  if (q.kind === 'SINGLE') {
    if (q.options.length < 2 || q.options.length > 6) bad('A single-choice question needs 2 to 6 options', 'options');
    if (q.correctIndex === undefined || q.correctIndex >= q.options.length) bad('Mark exactly one option as correct', 'correctIndex');
  } else if (q.kind === 'MULTIPLE') {
    const ci = q.correctIndexes ?? [];
    if (q.options.length < 3) bad('A multiple-select question needs at least 3 options', 'options');
    if (ci.length < 2 || new Set(ci).size !== ci.length || ci.some((i) => i >= q.options.length) || ci.length >= q.options.length) bad('Mark 2 or more correct options, but not all of them', 'correctIndexes');
  } else if (q.acceptedAnswers.length < 1) bad('A short-answer question needs at least one accepted answer', 'acceptedAnswers');
}).transform((q) => ({
  ...q,
  correctIndexes: q.kind === 'MULTIPLE' ? [...new Set(q.correctIndexes ?? [])].sort((a, b) => a - b) : q.kind === 'SINGLE' ? [q.correctIndex ?? 0] : [],
  correctIndex: q.kind === 'MULTIPLE' ? Math.min(...(q.correctIndexes ?? [0])) : q.correctIndex ?? 0,
  options: q.kind === 'SHORT' ? [] : q.options,
}));

export const assessmentContentSchema = z.object({
  slug, title: text(3, 150), skill: text(2, 60), description: text(10, 500),
  estimatedMinutes: z.coerce.number().int().min(1).max(180).default(15),
  passMarkPercent: z.coerce.number().int().min(1).max(100).default(60),
  relatedCourseSlug: slug.nullish().transform((v) => v ?? null),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
  questions: z.array(assessmentQuestionSchema).min(5).max(60),
});
export type AssessmentContent = z.output<typeof assessmentContentSchema>;
export type AssessmentQuestionContent = AssessmentContent['questions'][number];
