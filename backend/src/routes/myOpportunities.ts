import { Router } from 'express';
import { auth } from '../container';
import { wrap } from '../lib/http';
import { myApplications, mySaved, withdrawApplication } from '../services/opportunityService';
import { prismaOpportunityRepo as repo } from '../repos/prismaOpportunityRepo';
import { inviteStatusSchema } from '../lib/candidateSchema';
import { myInvitations, setInvitationStatus } from '../services/candidateService';
import { prismaCandidateRepo as candidateRepo } from '../repos/prismaCandidateRepo';

// Student-only: applications and saved listings, mounted at /api/me.
export const myOpportunitiesRouter = Router();
myOpportunitiesRouter.use(auth.requireAuth, auth.requireRole('STUDENT'));
myOpportunitiesRouter.get('/applications', wrap(async (req, res) => { res.json({ applications: await myApplications(repo, req.user!.id) }); }));
myOpportunitiesRouter.post('/applications/:id/withdraw', wrap(async (req, res) => { res.json(await withdrawApplication(repo, req.user!.id, String(req.params.id).slice(0, 40))); }));
myOpportunitiesRouter.get('/saved', wrap(async (req, res) => { res.json({ saved: await mySaved(repo, req.user!.id) }); }));

// Invitations from verified employers who found the student through candidate search.
myOpportunitiesRouter.get('/invitations', wrap(async (req, res) => { res.json({ invitations: await myInvitations(candidateRepo, req.user!.id) }); }));
myOpportunitiesRouter.post('/invitations/:id/status', wrap(async (req, res) => { res.json(await setInvitationStatus(candidateRepo, req.user!.id, String(req.params.id).slice(0, 40), inviteStatusSchema.parse(req.body).status)); }));
