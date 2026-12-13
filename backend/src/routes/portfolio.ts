import { Router, type Request } from 'express';
import { auth } from '../container';
import { wrap } from '../lib/http';
import { portfolioSettingsSchema, projectCreateSchema, projectUpdateSchema, reorderSchema, showcaseQuerySchema, skillsInputSchema } from '../lib/portfolioSchema';
import { addProject, editProject, getMyPortfolio, getPublicPortfolio, getSkills, importableSubmissions, importSubmission, listShowcase, removeProject, reorderProjects, saveSkills, updatePortfolio, type Viewer } from '../services/portfolioService';
import { prismaPortfolioRepo as repo } from '../repos/prismaPortfolioRepo';

export const portfolioRouter = Router();
const viewerOf = (req: Request): Viewer | null => (req.user ? { id: req.user.id, role: req.user.role } : null);
const student = [auth.requireAuth, auth.requireRole('STUDENT')];
const id = (v: unknown) => String(v).slice(0, 40);

// Public view (private portfolios answer 404 unless the viewer is the owner, an admin, or an employer the student shared it with).
portfolioRouter.get('/public/:slug', wrap(async (req, res) => { res.setHeader('Cache-Control', 'private, no-store'); res.json(await getPublicPortfolio(repo, String(req.params.slug).slice(0, 60), viewerOf(req))); }));

// Builder (students only). GET creates a private starter portfolio the first time.
portfolioRouter.get('/me', ...student, wrap(async (req, res) => { res.json(await getMyPortfolio(repo, req.user!.id)); }));
portfolioRouter.patch('/me', ...student, wrap(async (req, res) => { res.json(await updatePortfolio(repo, req.user!.id, portfolioSettingsSchema.parse(req.body))); }));
portfolioRouter.post('/me/projects', ...student, wrap(async (req, res) => { res.status(201).json(await addProject(repo, req.user!.id, projectCreateSchema.parse(req.body))); }));
portfolioRouter.post('/me/projects/reorder', ...student, wrap(async (req, res) => { res.json(await reorderProjects(repo, req.user!.id, reorderSchema.parse(req.body).ids)); }));
portfolioRouter.patch('/me/projects/:id', ...student, wrap(async (req, res) => { res.json(await editProject(repo, req.user!.id, id(req.params.id), projectUpdateSchema.parse(req.body))); }));
portfolioRouter.delete('/me/projects/:id', ...student, wrap(async (req, res) => { res.json(await removeProject(repo, req.user!.id, id(req.params.id))); }));
portfolioRouter.get('/me/importable', ...student, wrap(async (req, res) => { res.json({ items: await importableSubmissions(repo, req.user!.id) }); }));
portfolioRouter.post('/me/import/:submissionId', ...student, wrap(async (req, res) => { res.status(201).json(await importSubmission(repo, req.user!.id, id(req.params.submissionId))); }));
portfolioRouter.get('/me/skills', ...student, wrap(async (req, res) => { res.json(await getSkills(repo, req.user!.id)); }));
portfolioRouter.put('/me/skills', ...student, wrap(async (req, res) => { res.json(await saveSkills(repo, req.user!.id, skillsInputSchema.parse(req.body).skills)); }));

export const showcaseRouter = Router();
showcaseRouter.get('/', wrap(async (req, res) => { res.json(await listShowcase(repo, showcaseQuerySchema.parse(req.query))); }));
