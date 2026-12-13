import { Router } from 'express';
import { auth } from '../container';
import { wrap } from '../lib/http';
import { verificationSubmitSchema } from '../lib/verificationSchema';
import { getMyVerification, submitVerification } from '../services/employerVerificationService';
import { prismaVerificationRepo as repo } from '../repos/prismaVerificationRepo';

// /api/employer/verification: the employer's own request. The badge itself can only be set by an admin.
export const employerVerificationRouter = Router();
employerVerificationRouter.use(auth.requireAuth, auth.requireRole('EMPLOYER'));
employerVerificationRouter.get('/', wrap(async (req, res) => { res.json(await getMyVerification(repo, req.user!.id)); }));
employerVerificationRouter.post('/', wrap(async (req, res) => { res.status(201).json(await submitVerification(repo, req.user!.id, verificationSubmitSchema.parse(req.body))); }));
