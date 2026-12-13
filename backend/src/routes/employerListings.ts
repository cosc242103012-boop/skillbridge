import { Router } from 'express';
import { auth } from '../container';
import { wrap } from '../lib/http';
import { applicantQuerySchema, applicationStatusSchema, opportunityCreateSchema, opportunityPatchSchema, opportunityStatusSchema } from '../lib/opportunitySchema';
import { createListing, deleteListing, employerListing, employerListings, listApplicants, setListingStatus, updateApplicationStatus, updateListing } from '../services/opportunityService';
import { prismaOpportunityRepo as repo } from '../repos/prismaOpportunityRepo';

// Employer listings and applicants, mounted at /api/employer. Every service call is scoped to the logged-in employer's own profile.
export const employerListingsRouter = Router();
employerListingsRouter.use(auth.requireAuth, auth.requireRole('EMPLOYER'));
const id = (v: unknown) => String(v).slice(0, 40);

employerListingsRouter.get('/listings', wrap(async (req, res) => { res.json(await employerListings(repo, req.user!.id)); }));
employerListingsRouter.post('/listings', wrap(async (req, res) => { res.status(201).json(await createListing(repo, req.user!.id, opportunityCreateSchema.parse(req.body))); }));
employerListingsRouter.get('/listings/:id', wrap(async (req, res) => { res.json(await employerListing(repo, req.user!.id, id(req.params.id))); }));
employerListingsRouter.patch('/listings/:id', wrap(async (req, res) => { res.json(await updateListing(repo, req.user!.id, id(req.params.id), opportunityPatchSchema.parse(req.body))); }));
employerListingsRouter.post('/listings/:id/status', wrap(async (req, res) => { res.json(await setListingStatus(repo, req.user!.id, id(req.params.id), opportunityStatusSchema.parse(req.body).status)); }));
employerListingsRouter.delete('/listings/:id', wrap(async (req, res) => { res.json(await deleteListing(repo, req.user!.id, id(req.params.id))); }));
employerListingsRouter.get('/listings/:id/applicants', wrap(async (req, res) => { res.setHeader('Cache-Control', 'private, no-store'); res.json(await listApplicants(repo, req.user!.id, id(req.params.id), applicantQuerySchema.parse(req.query))); }));
employerListingsRouter.patch('/applications/:id', wrap(async (req, res) => { res.json(await updateApplicationStatus(repo, req.user!.id, id(req.params.id), applicationStatusSchema.parse(req.body))); }));
