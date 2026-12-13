import { Router } from 'express';
import { auth } from '../container';
import { wrap } from '../lib/http';
import { adminListingQuerySchema, moderationActionSchema } from '../lib/moderationSchema';
import { employerListQuerySchema, verificationDecisionSchema, verificationListQuerySchema, verificationNoteSchema } from '../lib/verificationSchema';
import { adminListingDetail, adminListings, dismissReports, moderateListing } from '../services/moderationService';
import { adminListEmployers, adminListVerifications, decideVerification, setEmployerBadge } from '../services/employerVerificationService';
import { prismaModerationRepo as mod } from '../repos/prismaModerationRepo';
import { prismaVerificationRepo as ver } from '../repos/prismaVerificationRepo';

// Admin-only: listing moderation, employer verification and employer management, mounted at /api/admin.
export const adminModerationRouter = Router();
adminModerationRouter.use(auth.requireAuth, auth.requireRole('ADMIN'));
const id = (v: unknown) => String(v).slice(0, 40);

adminModerationRouter.get('/listings', wrap(async (req, res) => { res.json(await adminListings(mod, adminListingQuerySchema.parse(req.query))); }));
adminModerationRouter.get('/listings/:id', wrap(async (req, res) => { res.json(await adminListingDetail(mod, id(req.params.id))); }));
adminModerationRouter.post('/listings/:id/moderate', wrap(async (req, res) => { res.json(await moderateListing(mod, req.user!.id, id(req.params.id), moderationActionSchema.parse(req.body))); }));
adminModerationRouter.post('/listings/:id/dismiss-reports', wrap(async (req, res) => { res.json(await dismissReports(mod, req.user!.id, id(req.params.id))); }));

adminModerationRouter.get('/verifications', wrap(async (req, res) => { res.json(await adminListVerifications(ver, verificationListQuerySchema.parse(req.query))); }));
adminModerationRouter.post('/verifications/:id/decide', wrap(async (req, res) => { res.json(await decideVerification(ver, req.user!.id, id(req.params.id), verificationDecisionSchema.parse(req.body))); }));
adminModerationRouter.get('/employers', wrap(async (req, res) => { res.json(await adminListEmployers(ver, employerListQuerySchema.parse(req.query))); }));
adminModerationRouter.post('/employers/:id/verify', wrap(async (req, res) => { res.json(await setEmployerBadge(ver, req.user!.id, id(req.params.id), true, verificationNoteSchema.parse(req.body).note)); }));
adminModerationRouter.post('/employers/:id/revoke', wrap(async (req, res) => { res.json(await setEmployerBadge(ver, req.user!.id, id(req.params.id), false, verificationNoteSchema.parse(req.body).note)); }));
