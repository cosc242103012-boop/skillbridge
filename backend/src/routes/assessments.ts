import { Router } from 'express';
import { z } from 'zod';
import { auth } from '../container';
import { wrap } from '../lib/http';
import { attemptHistory, getAssessmentForTaking, listAssessments, submitAssessment } from '../services/assessmentService';
import { prismaAssessmentRepo as repo } from '../repos/prismaAssessmentRepo';

export const assessmentsRouter = Router();
assessmentsRouter.use(auth.requireAuth, auth.requireRole('STUDENT'));

const slugParam = z.string().regex(/^[a-z0-9-]{1,80}$/);
const idText = z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);
const submitBody = z.object({
  answers: z.array(z.object({
    questionId: idText, selectedIndex: z.number().int().min(0).max(10).nullish(),
    selectedIndexes: z.array(z.number().int().min(0).max(10)).max(10).optional(), text: z.string().max(300).nullish(),
  }).strict()).max(100),
}).strict();

assessmentsRouter.get('/', wrap(async (req, res) => { res.json(await listAssessments(repo, req.user!.id)); }));
assessmentsRouter.get('/history', wrap(async (req, res) => { res.json({ items: await attemptHistory(repo, req.user!.id, Number(req.query.limit) || 100) }); }));
assessmentsRouter.get('/:slug', wrap(async (req, res) => { res.json(await getAssessmentForTaking(repo, req.user!.id, slugParam.parse(req.params.slug))); }));
assessmentsRouter.post('/:slug/submit', wrap(async (req, res) => {
  const { answers } = submitBody.parse(req.body);
  res.json(await submitAssessment(repo, req.user!.id, slugParam.parse(req.params.slug), answers));
}));
