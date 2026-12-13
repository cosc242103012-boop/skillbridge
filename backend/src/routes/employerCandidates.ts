import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { auth } from '../container';
import { wrap } from '../lib/http';
import { candidateQuerySchema, inviteInputSchema, saveCandidateSchema } from '../lib/candidateSchema';
import { candidateProfile, inviteCandidate, savedCandidates, saveCandidate, searchCandidates } from '../services/candidateService';
import { prismaCandidateRepo as repo } from '../repos/prismaCandidateRepo';

// /api/employer/candidates: verified employers only (enforced in the service, not just here).
export const employerCandidatesRouter = Router();
employerCandidatesRouter.use(auth.requireAuth, auth.requireRole('EMPLOYER'));
const id = (v: unknown) => String(v).slice(0, 40);
// Searching is rate limited per account so profiles cannot be harvested in bulk.
const searchLimiter = rateLimit({ windowMs: 10 * 60_000, limit: 90, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `cand:${(req as { user?: { id: string } }).user?.id ?? 'anon'}`, message: { error: 'You are searching very quickly. Please wait a few minutes.' } });
const noStore = (res: { setHeader(k: string, v: string): unknown }) => res.setHeader('Cache-Control', 'private, no-store');

employerCandidatesRouter.get('/', searchLimiter, wrap(async (req, res) => { noStore(res); res.json(await searchCandidates(repo, req.user!.id, candidateQuerySchema.parse(req.query))); }));
employerCandidatesRouter.get('/saved', wrap(async (req, res) => { noStore(res); res.json(await savedCandidates(repo, req.user!.id)); }));
employerCandidatesRouter.get('/:id', wrap(async (req, res) => { noStore(res); res.json(await candidateProfile(repo, req.user!.id, id(req.params.id))); }));
employerCandidatesRouter.put('/:id/save', wrap(async (req, res) => { res.json(await saveCandidate(repo, req.user!.id, id(req.params.id), true, saveCandidateSchema.parse(req.body ?? {}).note)); }));
employerCandidatesRouter.delete('/:id/save', wrap(async (req, res) => { res.json(await saveCandidate(repo, req.user!.id, id(req.params.id), false)); }));
employerCandidatesRouter.post('/:id/invite', wrap(async (req, res) => { res.status(201).json(await inviteCandidate(repo, req.user!.id, id(req.params.id), inviteInputSchema.parse(req.body))); }));
