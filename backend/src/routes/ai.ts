import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { auth } from '../container';
import { env } from '../config/env';
import { wrap } from '../lib/http';
import { chatInputSchema, recommendationQuerySchema } from '../lib/aiSchema';
import { assistantStatus, chat, deleteConversation, getConversation, listConversations, recommendationsFor } from '../services/aiAssistantService';
import { prismaAssistantRepo as repo } from '../repos/prismaAssistantRepo';

// /api/ai: student-only. Provider settings come from the server environment; the key never leaves the server.
export const aiRouter = Router();
aiRouter.use(auth.requireAuth, auth.requireRole('STUDENT'));
const cfg = () => ({ provider: env.AI_PROVIDER, baseUrl: env.AI_BASE_URL, apiKey: env.AI_API_KEY, model: env.AI_MODEL });
const id = (v: unknown) => String(v).slice(0, 40);
// A short burst limit per student on top of the daily cap in the service.
const chatLimiter = rateLimit({ windowMs: 5 * 60_000, limit: 25, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `ai:${(req as { user?: { id: string } }).user?.id ?? 'anon'}`, message: { error: 'You are sending messages very quickly. Please wait a moment.' } });

aiRouter.get('/status', wrap(async (_req, res) => { res.json(assistantStatus(cfg())); }));
aiRouter.get('/conversations', wrap(async (req, res) => { res.json(await listConversations(repo, req.user!.id)); }));
aiRouter.get('/conversations/:id', wrap(async (req, res) => { res.json(await getConversation(repo, req.user!.id, id(req.params.id))); }));
aiRouter.delete('/conversations/:id', wrap(async (req, res) => { res.json(await deleteConversation(repo, req.user!.id, id(req.params.id))); }));
aiRouter.post('/chat', chatLimiter, wrap(async (req, res) => { res.json(await chat(repo, cfg(), req.user!.id, chatInputSchema.parse(req.body))); }));
aiRouter.get('/recommendations', wrap(async (req, res) => { res.setHeader('Cache-Control', 'private, no-store'); res.json(await recommendationsFor(repo, req.user!.id, recommendationQuerySchema.parse(req.query).role)); }));
