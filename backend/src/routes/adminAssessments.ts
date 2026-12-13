import { Router } from 'express';
import { auth } from '../container';
import { wrap } from '../lib/http';
import { parseWithPaths } from '../lib/zodFields';
import { assessmentCreateSchema, assessmentStatusSchema, assessmentUpdateSchema, questionIdsFrom } from '../lib/assessmentAdminSchema';
import { createAssessment, deleteAssessment, getAssessment, listAssessments, setAssessmentStatus, updateAssessment } from '../services/assessmentAdminService';
import { prismaAssessmentAdminRepo as repo } from '../repos/prismaAssessmentAdminRepo';

// /api/admin/assessments: edit the standalone skill assessments from the admin dashboard (admins only).
export const adminAssessmentsRouter = Router();
adminAssessmentsRouter.use(auth.requireAuth, auth.requireRole('ADMIN'));
const id = (v: unknown) => String(v).slice(0, 40);

adminAssessmentsRouter.get('/', wrap(async (_req, res) => { res.json(await listAssessments(repo)); }));
adminAssessmentsRouter.get('/:id', wrap(async (req, res) => { res.json(await getAssessment(repo, id(req.params.id))); }));
adminAssessmentsRouter.post('/', wrap(async (req, res) => { res.status(201).json(await createAssessment(repo, parseWithPaths(assessmentCreateSchema, req.body))); }));
adminAssessmentsRouter.put('/:id', wrap(async (req, res) => {
  const { questions, ...meta } = parseWithPaths(assessmentUpdateSchema, req.body);
  res.json(await updateAssessment(repo, id(req.params.id), meta, questions, { ids: questionIdsFrom(req.body), requestedSlug: (req.body as { slug?: unknown })?.slug }));
}));
adminAssessmentsRouter.patch('/:id/status', wrap(async (req, res) => { res.json(await setAssessmentStatus(repo, id(req.params.id), parseWithPaths(assessmentStatusSchema, req.body).status)); }));
adminAssessmentsRouter.delete('/:id', wrap(async (req, res) => { res.json(await deleteAssessment(repo, id(req.params.id))); }));
