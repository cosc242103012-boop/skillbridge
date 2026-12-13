import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { contactRepo, mailer, publicStats, settingsRepo } from '../container';
import { wrap } from '../lib/http';
import { contactSchema } from '../lib/validation';
import { submitContact } from '../services/contactService';
import { getSettings } from '../services/settingsService';

// Unauthenticated, read-only facts for the public site.
export const publicRouter = Router();
publicRouter.get('/stats', wrap(async (_req, res) => { res.set('Cache-Control', 'public, max-age=30'); res.json(await publicStats.get()); }));
publicRouter.get('/settings', wrap(async (_req, res) => {
  const s = await getSettings(settingsRepo);
  res.json({ announcement: s.announcement, studentRegistration: s.studentRegistration, employerRegistration: s.employerRegistration, contactForm: s.contactForm, passwordResetEmail: mailer.configured });
}));

export const contactRouter = Router();
const limiter = rateLimit({ windowMs: 60 * 60_000, limit: 8, standardHeaders: true, legacyHeaders: false, message: { error: 'You have sent several messages already. Please try again later.' } });
contactRouter.post('/', limiter, wrap(async (req, res) => {
  await submitContact(contactRepo, await getSettings(settingsRepo), contactSchema.parse(req.body));
  res.status(201).json({ ok: true });
}));
