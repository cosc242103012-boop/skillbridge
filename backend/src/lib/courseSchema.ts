// One schema describes a whole course (modules, lessons, quizzes, projects, resources).
// It validates the starter content files, the admin editor's save request, and what the PDF generator receives.
import { z } from 'zod';
import { isAllowedVideoUrl } from './video';

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens').max(80);
const id = z.string().max(40).optional();
const optText = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

export const codeExampleSchema = z.object({ language: text(1, 20), title: text(1, 120), code: z.string().min(1).max(8000) });
export const exerciseSchema = z.object({ id, prompt: text(5, 2000), starterCode: z.string().max(4000).nullish().transform((v) => v || null), solutionNote: optText(2000) });
export const lessonSchema = z.object({
  id, title: text(2, 150), type: z.enum(['READING', 'VIDEO', 'EXERCISE', 'QUIZ', 'PROJECT']).default('READING'),
  estimatedMinutes: z.coerce.number().int().min(1).max(240).default(10),
  content: text(20, 20000), codeExamples: z.array(codeExampleSchema).max(10).default([]), exercises: z.array(exerciseSchema).max(10).default([]),
  imageUrls: z.array(z.string().url().max(500)).max(10).default([]), videoUrl: z.string().max(500).nullish().transform((v) => (v ?? '').trim() || null).refine((v) => v === null || isAllowedVideoUrl(v), 'Use a YouTube, Vimeo or direct https .mp4/.webm link.'),
});
export const questionSchema = z.object({ id, prompt: text(5, 500), options: z.array(text(1, 300)).min(2).max(6), correctIndex: z.coerce.number().int().min(0), explanation: optText(1000) })
  .refine((q) => q.correctIndex < q.options.length, { message: 'Correct answer must be one of the options', path: ['correctIndex'] });
export const quizSchema = z.object({ id, title: text(2, 150), description: optText(500), passMarkPercent: z.coerce.number().int().min(1).max(100).default(70), questions: z.array(questionSchema).min(1).max(50) });
export const moduleSchema = z.object({ id, title: text(2, 150), summary: optText(600), lessons: z.array(lessonSchema).min(1).max(60), quiz: quizSchema.nullish().transform((v) => v ?? undefined) });
export const projectSchema = z.object({ id, title: text(2, 150), brief: text(10, 3000), deliverables: z.array(text(1, 300)).max(12).default([]), isFinal: z.boolean().default(false) });
export const resourceSchema = z.object({ id, title: text(2, 150), url: z.string().url().max(500), kind: z.enum(['article', 'docs', 'video', 'book']).default('article') });

export const courseContentSchema = z.object({
  slug, title: text(3, 150), pathKey: slug, category: text(2, 60), summary: text(10, 300), overview: text(20, 4000),
  objectives: z.array(text(3, 300)).min(1).max(20), prerequisites: z.array(text(2, 300)).max(20).default([]),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('BEGINNER'), estimatedHours: z.coerce.number().int().min(1).max(400),
  coverImageUrl: z.string().url().max(500).nullish().transform((v) => v || null), badge: optText(30),
  passMarkPercent: z.coerce.number().int().min(1).max(100).default(70), status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
  roadmapSummary: optText(600),
  modules: z.array(moduleSchema).min(1).max(40), finalExam: quizSchema.nullish().transform((v) => v ?? undefined),
  projects: z.array(projectSchema).max(20).default([]), resources: z.array(resourceSchema).max(30).default([]),
}).refine((c) => c.projects.filter((p) => p.isFinal).length <= 1, { message: 'A course can have only one final project', path: ['projects'] });

export type CourseContent = z.output<typeof courseContentSchema>;
export type CourseContentInput = z.input<typeof courseContentSchema>;
export type LessonContent = z.output<typeof lessonSchema>;
export type QuizContent = z.output<typeof quizSchema>;
