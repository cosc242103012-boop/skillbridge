import { Router, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { adminUserRepo, auth, authConfig, authRepo, emailVerifyRepo, mailer, settingsRepo } from '../container';
import { wrap } from '../lib/http';
import { forgotPasswordSchema, loginSchema, registerSchema, resendVerificationSchema, resetPasswordSchema, verifyEmailSchema } from '../lib/validation';
import { createAccount, login, logout, register } from '../services/authService';
import { checkVerifyToken, resendVerification, startVerification, verificationRequired, verifyEmail } from '../services/emailVerificationService';
import { checkResetToken, requestPasswordReset, resetPassword } from '../services/adminUserService';
import { assertRegistrationOpen, getSettings } from '../services/settingsService';
import { SESSION_COOKIE, sessionCookieOptions } from '../middleware/authCore';

export const authRouter = Router();
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } });
const setCookie = (res: Response, token: string, expiresAt: Date) => res.cookie(SESSION_COOKIE, token, sessionCookieOptions(env.NODE_ENV === 'production', expiresAt));

authRouter.post('/register', limiter, wrap(async (req, res) => {
  const input = registerSchema.parse(req.body);
  const settings = await getSettings(settingsRepo);
  assertRegistrationOpen(settings, input.role);
  if (verificationRequired(settings.requireEmailVerification, mailer)) {
    // No session yet: the account works only after the emailed link is confirmed.
    const user = await createAccount(authRepo, input, true);
    const sent = await startVerification(emailVerifyRepo, mailer, user, env.CLIENT_ORIGIN);
    res.status(201).json({ verificationRequired: true, email: user.email, emailSent: sent.sent }); return;
  }
  const r = await register(authRepo, authConfig, input, req.get('user-agent') ?? undefined);
  setCookie(res, r.token, r.expiresAt); res.status(201).json({ user: r.user });
}));
authRouter.post('/login', limiter, wrap(async (req, res) => {
  const r = await login(authRepo, authConfig, loginSchema.parse(req.body), ['STUDENT', 'EMPLOYER'], req.get('user-agent') ?? undefined);
  setCookie(res, r.token, r.expiresAt); res.json({ user: r.user });
}));
authRouter.post('/admin/login', limiter, wrap(async (req, res) => {
  const r = await login(authRepo, authConfig, loginSchema.parse(req.body), ['ADMIN'], req.get('user-agent') ?? undefined);
  setCookie(res, r.token, r.expiresAt); res.json({ user: r.user });
}));
authRouter.post('/logout', wrap(async (req, res) => {
  await logout(authRepo, req.cookies?.[SESSION_COOKIE]);
  res.clearCookie(SESSION_COOKIE, { path: '/' }); res.json({ ok: true });
}));
authRouter.get('/me', auth.requireAuth, (req, res) => res.json({ user: req.user }));

// Password reset. Self-service needs email (MAIL_DRIVER); without it, administrators issue one-time links instead.
authRouter.post('/forgot-password', limiter, wrap(async (req, res) => {
  const { email } = forgotPasswordSchema.parse(req.body);
  await requestPasswordReset(adminUserRepo, mailer, email, env.CLIENT_ORIGIN);
  res.json({ ok: true, emailEnabled: mailer.configured }); // identical for known and unknown emails
}));
authRouter.get('/reset-password/check', limiter, wrap(async (req, res) => { res.json({ valid: await checkResetToken(adminUserRepo, String(req.query.token ?? '')) }); }));
authRouter.post('/reset-password', limiter, wrap(async (req, res) => {
  const { token, password } = resetPasswordSchema.parse(req.body);
  res.json(await resetPassword(adminUserRepo, token, password));
}));

// Email verification (only enforced when an administrator enables it AND a mail provider is configured).
authRouter.get('/verify-email/check', limiter, wrap(async (req, res) => { res.json({ valid: await checkVerifyToken(emailVerifyRepo, String(req.query.token ?? '')) }); }));
authRouter.post('/verify-email', limiter, wrap(async (req, res) => { res.json(await verifyEmail(emailVerifyRepo, verifyEmailSchema.parse(req.body).token)); }));
authRouter.post('/resend-verification', limiter, wrap(async (req, res) => {
  await resendVerification(emailVerifyRepo, mailer, resendVerificationSchema.parse(req.body).email, env.CLIENT_ORIGIN);
  res.json({ ok: true, emailEnabled: mailer.configured }); // identical for every address
}));
