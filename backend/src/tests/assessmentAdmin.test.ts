import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MemAssessmentAdminRepo } from './phase7Memory';
import * as svc from '../services/assessmentAdminService';
import { assessmentCreateSchema, assessmentStatusSchema, assessmentUpdateSchema, questionIdsFrom } from '../lib/assessmentAdminSchema';
import { assessmentContentSchema } from '../lib/assessmentSchema';
import { parseWithPaths, zodFields } from '../lib/zodFields';
import { AppError } from '../lib/errors';

const rejects = (p: Promise<unknown>, status: number, re?: RegExp) => assert.rejects(p, (e: unknown) => e instanceof AppError && e.status === status && (!re || re.test(e.message)));
const single = (i: number) => ({ kind: 'SINGLE', prompt: `Question number ${i}?`, options: ['A', 'B', 'C'], correctIndex: 1, topic: 'Basics', points: 1 });
const draft = (over: Record<string, unknown> = {}) => ({ slug: 'css-basics', title: 'CSS Basics', skill: 'CSS', description: 'Checks the fundamentals of CSS.', estimatedMinutes: 10, passMarkPercent: 60, relatedCourseSlug: 'web-development', questions: [1, 2, 3, 4, 5].map(single), ...over });
const make = async (repo: MemAssessmentAdminRepo, over: Record<string, unknown> = {}) => (await svc.createAssessment(repo, assessmentCreateSchema.parse(draft(over)))).assessment;
const meta = (o: Record<string, unknown> = {}) => assessmentUpdateSchema.parse(draft(o));

test('validation reuses the import rules and reports each problem under its own path', () => {
  assert.equal(assessmentCreateSchema.parse(draft()).status, 'DRAFT', 'new assessments are drafts'); assert.equal(assessmentCreateSchema.safeParse(draft({ questions: [1, 2, 3].map(single) })).success, false, 'at least 5 questions');
  const bad = assessmentCreateSchema.safeParse(draft({ questions: [single(1), single(2), { ...single(3), correctIndex: 9 }, { kind: 'MULTIPLE', prompt: 'Pick the right ones', options: ['a', 'b', 'c'], correctIndexes: [0] }, { kind: 'SHORT', prompt: 'Name the property', acceptedAnswers: [] }] }));
  if (bad.success) throw new Error('expected the invalid assessment to be rejected'); const f = zodFields(bad.error);
  assert.ok(f['questions.2.correctIndex'], JSON.stringify(f)); assert.ok(f['questions.3.correctIndexes'] && f['questions.4.acceptedAnswers']); assert.ok(!f['questions.0.options'] && !f['questions.1.options'], 'valid questions are not flagged');
  assert.throws(() => parseWithPaths(assessmentCreateSchema, draft({ slug: 'Bad Slug' })), (e: unknown) => e instanceof AppError && e.status === 400 && !!(e.fields as Record<string, string[]>).slug);
  assert.ok(!('slug' in assessmentUpdateSchema.parse(draft())), 'the address is not editable'); assert.ok(!('status' in assessmentUpdateSchema.parse(draft({ status: 'PUBLISHED' }))), 'status has its own endpoint'); assert.equal(assessmentStatusSchema.safeParse({ status: 'LIVE' }).success, false);
  assert.deepEqual(questionIdsFrom({ questions: [{ id: 'q1' }, {}, { id: 5 }, { id: 'x'.repeat(41) }] }), ['q1', null, null, null]); assert.equal(questionIdsFrom({}), undefined);
});

test('creating: starts as a draft, the address must be unique, the related course must exist', async () => {
  const repo = new MemAssessmentAdminRepo(); const a = await make(repo); assert.equal(a.status, 'DRAFT'); assert.equal(a.questions.length, 5); assert.ok(a.questions.every((q) => q.id)); assert.equal(a.attemptCount, 0);
  await rejects(svc.createAssessment(repo, assessmentCreateSchema.parse(draft())), 409, /already used/); await rejects(svc.createAssessment(repo, assessmentCreateSchema.parse(draft({ slug: 'other', relatedCourseSlug: 'no-such-course' }))), 422, /no course/);
  assert.ok(await svc.createAssessment(repo, assessmentCreateSchema.parse(draft({ slug: 'no-course', relatedCourseSlug: null })))); assert.equal((await svc.listAssessments(repo)).assessments.length, 2);
  const s = (await svc.listAssessments(repo)).assessments[0]; assert.deepEqual([s.slug, s.questionCount, s.attemptCount, s.status], ['css-basics', 5, 0, 'DRAFT']); await rejects(svc.getAssessment(repo, 'missing'), 404);
});

test('editing: replaces content, keeps ids of existing questions, treats unknown ids as new, removes dropped questions, refuses an address change', async () => {
  const repo = new MemAssessmentAdminRepo(); const a = await make(repo); const [q0, q1, q2] = a.questions;
  const edited = [{ ...single(1), prompt: 'Reworded first question?' }, single(2), { ...single(9), prompt: 'A brand new question?' }, single(4), single(5), single(6)];
  const r = await svc.updateAssessment(repo, a.id, meta({ title: 'CSS Basics v2', passMarkPercent: 70, questions: edited }), assessmentUpdateSchema.parse(draft({ questions: edited })).questions, { ids: [q0.id, q1.id, 'forged-or-foreign-id', q2.id, null, null] });
  assert.equal(r.assessment.title, 'CSS Basics v2'); assert.equal(r.assessment.passMarkPercent, 70); const qs = r.assessment.questions; assert.equal(qs.length, 6);
  assert.equal(qs[0].id, q0.id); assert.equal(qs[0].prompt, 'Reworded first question?'); assert.equal(qs[1].id, q1.id); assert.equal(qs[3].id, q2.id, 'a moved question keeps its id');
  assert.ok(![q0.id, q1.id, q2.id].includes(qs[2].id), 'an unknown id never reuses or hijacks another row'); assert.ok(qs[2].id !== 'forged-or-foreign-id'); assert.deepEqual(repo.deletedQuestionIds.sort(), [a.questions[3].id, a.questions[4].id].sort(), 'questions no longer present are removed');
  await rejects(svc.updateAssessment(repo, a.id, meta(), assessmentUpdateSchema.parse(draft()).questions, { requestedSlug: 'renamed' }), 409, /cannot be changed/); assert.equal((await svc.updateAssessment(repo, a.id, meta(), assessmentUpdateSchema.parse(draft()).questions, { requestedSlug: 'css-basics' })).assessment.slug, 'css-basics');
  await rejects(svc.updateAssessment(repo, a.id, meta({ relatedCourseSlug: 'ghost' }), assessmentUpdateSchema.parse(draft()).questions), 422, /no course/); await rejects(svc.updateAssessment(repo, a.id, meta(), assessmentUpdateSchema.parse(draft()).questions, { ids: ['only-one'] }), 400, /ids/); await rejects(svc.updateAssessment(repo, 'missing', meta(), []), 404);
});

test('publishing: only complete content goes live; archive and draft are reversible; repeating a status is harmless', async () => {
  const repo = new MemAssessmentAdminRepo(); const a = await make(repo);
  assert.equal((await svc.setAssessmentStatus(repo, a.id, 'PUBLISHED')).assessment.status, 'PUBLISHED'); assert.equal((await svc.setAssessmentStatus(repo, a.id, 'PUBLISHED')).assessment.status, 'PUBLISHED');
  assert.equal((await svc.setAssessmentStatus(repo, a.id, 'ARCHIVED')).assessment.status, 'ARCHIVED'); assert.equal((await svc.setAssessmentStatus(repo, a.id, 'DRAFT')).assessment.status, 'DRAFT');
  repo.rows[0].questions = repo.rows[0].questions.slice(0, 3); // content that would not pass the import rules (for example saved before a rule existed)
  await assert.rejects(svc.setAssessmentStatus(repo, a.id, 'PUBLISHED'), (e: unknown) => e instanceof AppError && e.status === 422 && /not complete enough/.test(e.message) && !!(e.fields as Record<string, string[]>).questions); assert.equal(repo.rows[0].status, 'DRAFT', 'it stayed a draft');
  repo.rows[0].questions = (await make(repo, { slug: 'x2' })).questions; repo.rows[0].relatedCourseSlug = 'deleted-course'; await rejects(svc.setAssessmentStatus(repo, a.id, 'PUBLISHED'), 422, /no course/);
  await rejects(svc.setAssessmentStatus(repo, 'missing', 'PUBLISHED'), 404);
});

test('deleting: allowed only when no student has attempted it; otherwise archive', async () => {
  const repo = new MemAssessmentAdminRepo(); const a = await make(repo); const b = await make(repo, { slug: 'used-one' }); repo.rows.find((r) => r.id === b.id)!.attemptCount = 3;
  await rejects(svc.deleteAssessment(repo, b.id), 409, /3 students have attempted.*Archive/); assert.equal(repo.rows.length, 2); await svc.deleteAssessment(repo, a.id); assert.equal(repo.rows.length, 1); await rejects(svc.deleteAssessment(repo, a.id), 404);
  repo.rows[0].attemptCount = 1; await rejects(svc.deleteAssessment(repo, b.id), 409, /1 student has attempted/);
});

test('the shipped assessments pass the same schema as the admin editor, so they can be opened and saved in it unchanged', () => {
  const dir = path.resolve(__dirname, '../../../content/assessment-data'); const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')); assert.ok(files.length >= 8);
  for (const f of files) { const raw = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); const asEditorSaves = { ...raw, questions: assessmentContentSchema.parse(raw).questions }; assert.ok(assessmentUpdateSchema.safeParse(asEditorSaves).success, f); }
});
