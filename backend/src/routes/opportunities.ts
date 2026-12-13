import { Router, type Request } from 'express';
import rateLimit from 'express-rate-limit';
import { auth } from '../container';
import { wrap } from '../lib/http';
import { applicationInputSchema, opportunityQuerySchema } from '../lib/opportunitySchema';
import { applyTo, getOpportunity, searchOpportunities, setSaved, type Viewer } from '../services/opportunityService';
import { reportInputSchema } from '../lib/moderationSchema';
import { reportListing } from '../services/moderationService';
import { prismaModerationRepo as moderationRepo } from '../repos/prismaModerationRepo';
import { prismaOpportunityRepo as repo } from '../repos/prismaOpportunityRepo';

export const opportunitiesRouter = Router();
const viewerOf = (req: Request): Viewer | null => (req.user ? { id: req.user.id, role: req.user.role } : null);
const student = [auth.requireAuth, auth.requireRole('STUDENT')];
const applyLimiter = rateLimit({ windowMs: 10 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many applications in a short time. Please wait a few minutes.' } });

// Public. Responses differ per viewer (saved, applied, skill match), so they must not be shared by a cache.
opportunitiesRouter.get('/', wrap(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.json(await searchOpportunities(repo, opportunityQuerySchema.parse(req.query), viewerOf(req)));
}));
opportunitiesRouter.get('/:id', wrap(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.json(await getOpportunity(repo, String(req.params.id).slice(0, 40), viewerOf(req)));
}));

opportunitiesRouter.post('/:id/apply', applyLimiter, ...student, wrap(async (req, res) => {
  res.status(201).json(await applyTo(repo, req.user!.id, String(req.params.id).slice(0, 40), applicationInputSchema.parse(req.body ?? {})));
}));
opportunitiesRouter.post('/:id/save', ...student, wrap(async (req, res) => { res.json(await setSaved(repo, req.user!.id, String(req.params.id).slice(0, 40), true)); }));
opportunitiesRouter.delete('/:id/save', ...student, wrap(async (req, res) => { res.json(await setSaved(repo, req.user!.id, String(req.params.id).slice(0, 40), false)); }));

// A student can report a listing that looks like a scam, is misleading or discriminatory. Admins review the reports.
opportunitiesRouter.post('/:id/report', ...student, wrap(async (req, res) => { res.status(201).json(await reportListing(moderationRepo, req.user!.id, String(req.params.id).slice(0, 40), reportInputSchema.parse(req.body))); }));
