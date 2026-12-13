// Converts a course loaded from the database (with its relations) back into the CourseContent shape
// used by the editor, the PDF generator and the API. Ordering always follows the stored positions.
import type { CourseContent } from './courseSchema';

type Pos = { position: number };
interface QuizRow { id: string; title: string; description: string | null; passMarkPercent: number; questions: (Pos & { id: string; prompt: string; options: string[]; correctIndex: number; explanation: string | null })[] }
export interface CourseRow {
  id: string; slug: string; title: string; pathKey: string; category: string; summary: string; overview: string; objectives: string[]; prerequisites: string[];
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'; estimatedHours: number; coverImageUrl: string | null; badge: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'; passMarkPercent: number; roadmap: { summary: string | null } | null;
  modules: (Pos & { id: string; title: string; summary: string | null; assessments: QuizRow[];
    lessons: (Pos & { id: string; title: string; type: 'READING' | 'VIDEO' | 'EXERCISE' | 'QUIZ' | 'PROJECT'; estimatedMinutes: number; contentMarkdown: string; codeExamples: unknown; imageUrls: string[]; videoUrl: string | null;
      exercises: (Pos & { id: string; prompt: string; starterCode: string | null; solutionNote: string | null })[] })[] })[];
  assessments: QuizRow[];
  projects: (Pos & { id: string; title: string; brief: string; deliverables: string[]; isFinal: boolean })[];
  resources: { id: string; title: string; url: string; kind: string }[];
}

const byPos = <T extends Pos>(a: T[]) => [...a].sort((x, y) => x.position - y.position);
const quiz = (q: QuizRow | undefined) => q && ({
  id: q.id, title: q.title, description: q.description, passMarkPercent: q.passMarkPercent,
  questions: byPos(q.questions).map((x) => ({ id: x.id, prompt: x.prompt, options: x.options, correctIndex: x.correctIndex, explanation: x.explanation })),
});

export function rowToContent(c: CourseRow): CourseContent {
  const codeList = (v: unknown) => (Array.isArray(v) ? (v as { language: string; title: string; code: string }[]) : []);
  return {
    slug: c.slug, title: c.title, pathKey: c.pathKey, category: c.category, summary: c.summary, overview: c.overview,
    objectives: c.objectives, prerequisites: c.prerequisites, difficulty: c.difficulty, estimatedHours: c.estimatedHours,
    coverImageUrl: c.coverImageUrl, badge: c.badge, passMarkPercent: c.passMarkPercent, status: c.status, roadmapSummary: c.roadmap?.summary ?? null,
    modules: byPos(c.modules).map((m) => ({
      id: m.id, title: m.title, summary: m.summary, quiz: quiz(m.assessments[0]),
      lessons: byPos(m.lessons).map((l) => ({
        id: l.id, title: l.title, type: l.type, estimatedMinutes: l.estimatedMinutes, content: l.contentMarkdown,
        codeExamples: codeList(l.codeExamples), imageUrls: l.imageUrls, videoUrl: l.videoUrl,
        exercises: byPos(l.exercises).map((e) => ({ id: e.id, prompt: e.prompt, starterCode: e.starterCode, solutionNote: e.solutionNote })),
      })),
    })),
    finalExam: quiz(c.assessments[0]),
    projects: byPos(c.projects).map((p) => ({ id: p.id, title: p.title, brief: p.brief, deliverables: p.deliverables, isFinal: p.isFinal })),
    resources: c.resources.map((r) => ({ id: r.id, title: r.title, url: r.url, kind: r.kind as 'article' | 'docs' | 'video' | 'book' })),
  };
}
