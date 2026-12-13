import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { auth } from '../container';
import { env } from '../config/env';
import { wrap } from '../lib/http';
import { aiAdminStatus, aiAdminTest, aiUsage } from '../services/aiAssistantService';
import { prismaAssistantRepo as repo } from '../repos/prismaAssistantRepo';

// /api/admin/ai: provider health for administrators. The key and the provider address never appear in any response.
export const adminAiRouter = Router();
adminAiRouter.use(auth.requireAuth, auth.requireRole('ADMIN'));
const cfg = () => ({ provider: env.AI_PROVIDER, baseUrl: env.AI_BASE_URL, apiKey: env.AI_API_KEY, model: env.AI_MODEL });
// A test call goes to the real provider (and may use free-tier quota), so it is limited per admin.
const testLimiter = rateLimit({ windowMs: 60_000, limit: 6, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `aitest:${(req as { user?: { id: string } }).user?.id ?? 'anon'}`, message: { error: 'Please wait a minute before testing the connection again.' } });

adminAiRouter.get('/status', wrap(async (_req, res) => { res.json(aiAdminStatus(cfg())); }));
adminAiRouter.post('/test', testLimiter, wrap(async (_req, res) => { res.json(await aiAdminTest(cfg())); }));
adminAiRouter.get('/usage', wrap(async (req, res) => { res.json(await aiUsage(repo, z.coerce.number().int().min(1).max(30).default(7).parse(req.query.days))); }));
