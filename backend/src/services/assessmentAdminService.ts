// Admin editing of standalone skill assessments (the plan's "content editing from the UI" for assessments).
// Rules: new ones are drafts; the address is permanent; only content that passes the same validation as the JSON import can be published;
// existing question ids are kept when a question is edited (so a student who is mid-attempt is not affected); history of past attempts is stored
// with each attempt, so editing never rewrites it; an assessment that students have attempted is archived, not deleted.
import { AppError } from '../lib/errors';
import { assessmentContentSchema, type AssessmentContent, type AssessmentQuestionContent } from '../lib/assessmentSchema';
import { zodFields } from '../lib/zodFields';

export type AStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type QuestionWithId = AssessmentQuestionContent & { id?: string };
export interface AdminQuestion extends AssessmentQuestionContent { id: string }
export interface AdminAssessment { id: string; slug: string; title: string; skill: string; description: string; estimatedMinutes: number; passMarkPercent: number; relatedCourseSlug: string | null; status: AStatus; questions: AdminQuestion[]; attemptCount: number }
export interface AdminAssessmentSummary { id: string; slug: string; title: string; skill: string; status: AStatus; estimatedMinutes: number; passMarkPercent: number; questionCount: number; attemptCount: number; relatedCourseSlug: string | null }
export type AssessmentMeta = Omit<AssessmentContent, 'slug' | 'status' | 'questions'>;

export interface AssessmentAdminRepo {
  list(): Promise<AdminAssessmentSummary[]>;
  get(id: string): Promise<AdminAssessment | null>;
  slugExists(slug: string): Promise<boolean>;
  courseSlugs(): Promise<Set<string>>;
  create(content: AssessmentContent): Promise<string>;
  /** Updates the questions whose id belongs to this assessment, creates the others, deletes the ones no longer present, and sets positions in array order. */
  update(id: string, meta: AssessmentMeta, questions: QuestionWithId[]): Promise<void>;
  setStatus(id: string, status: AStatus): Promise<void>;
  remove(id: string): Promise<void>;
}
const fail = (field: string, message: string, status = 422) => new AppError(status, message, { [field]: [message] });

async function checkCourse(repo: AssessmentAdminRepo, slug: string | null) {
  if (slug && !(await repo.courseSlugs()).has(slug)) throw fail('relatedCourseSlug', `There is no course with the address "${slug}".`);
}
async function load(repo: AssessmentAdminRepo, id: string): Promise<AdminAssessment> {
  const a = await repo.get(id); if (!a) throw new AppError(404, 'Assessment not found.'); return a;
}

export const listAssessments = async (repo: AssessmentAdminRepo) => ({ assessments: await repo.list() });
export const getAssessment = async (repo: AssessmentAdminRepo, id: string) => ({ assessment: await load(repo, id) });

export async function createAssessment(repo: AssessmentAdminRepo, content: AssessmentContent) {
  if (await repo.slugExists(content.slug)) throw fail('slug', 'That address is already used by another assessment.', 409);
  await checkCourse(repo, content.relatedCourseSlug);
  return { assessment: await load(repo, await repo.create(content)) };
}

export async function updateAssessment(repo: AssessmentAdminRepo, id: string, meta: AssessmentMeta, questions: QuestionWithId[], opts: { ids?: (string | null)[]; requestedSlug?: unknown } = {}) {
  const cur = await load(repo, id);
  if (opts.requestedSlug !== undefined && opts.requestedSlug !== cur.slug) throw fail('slug', 'The address of an assessment cannot be changed after it is created.', 409);
  if (opts.ids && opts.ids.length !== questions.length) throw new AppError(400, 'The list of question ids does not match the questions.');
  await checkCourse(repo, meta.relatedCourseSlug);
  await repo.update(id, meta, questions.map((q, i) => ({ ...q, id: opts.ids?.[i] ?? undefined })));
  return { assessment: await load(repo, id) };
}

export async function setAssessmentStatus(repo: AssessmentAdminRepo, id: string, status: AStatus) {
  const a = await load(repo, id);
  if (a.status === status) return { assessment: a };
  if (status === 'PUBLISHED') { // only content that would pass the JSON import can reach students
    const r = assessmentContentSchema.safeParse({ ...a, skill: a.skill, status: 'PUBLISHED', questions: a.questions.map(({ id: _id, ...q }) => q) });
    if (!r.success) throw new AppError(422, 'This assessment is not complete enough to publish. Fix the highlighted fields first.', zodFields(r.error));
    await checkCourse(repo, a.relatedCourseSlug);
  }
  await repo.setStatus(id, status);
  return { assessment: await load(repo, id) };
}

export async function deleteAssessment(repo: AssessmentAdminRepo, id: string) {
  const a = await load(repo, id);
  if (a.attemptCount > 0) throw new AppError(409, `${a.attemptCount} ${a.attemptCount === 1 ? 'student has' : 'students have'} attempted this assessment, so it cannot be deleted. Archive it instead; their history is kept.`);
  await repo.remove(id);
  return { ok: true };
}
