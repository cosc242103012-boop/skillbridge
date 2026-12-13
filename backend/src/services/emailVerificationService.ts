// Email verification for new self-service sign-ups. Same security model as password-reset links:
// 256-bit random token, only its SHA-256 hash is stored, single use, expiry, atomic claim.
// Rules:
//  - It applies only when an admin switched it on AND a mail provider is configured (otherwise nobody could ever verify).
//  - Only accounts created while it is on are flagged (mustVerifyEmail), so switching it on never locks out existing users.
//  - The emailed link opens a PAGE; verification happens when the person clicks a button (POST), so mail scanners that prefetch
//    links cannot consume the token.
import { AppError } from '../lib/errors';
import { hashToken, newSessionToken } from '../lib/crypto';
import type { Mailer } from '../lib/mailer';
import type { UserRecord } from './authService';
import type { AuditEntry } from './adminUserService';

export interface VerifyTokenRecord { id: string; userId: string; expiresAt: Date; usedAt: Date | null; user: UserRecord }
export interface EmailVerifyRepo {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  latestTokenAt(userId: string): Promise<Date | null>;
  createToken(t: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  findToken(tokenHash: string): Promise<VerifyTokenRecord | null>;
  /** Atomic: succeeds only if the token is unused and unexpired; then marks the account verified. */
  consumeToken(tokenId: string, userId: string, now: Date): Promise<boolean>;
  audit(e: AuditEntry): Promise<void>;
}
export type Background = (job: () => Promise<void>) => Promise<void> | void;
export interface Opts { now?: Date; background?: Background; log?: (s: string) => void }
export const VERIFY_LINK_HOURS = 24, RESEND_COOLDOWN_SECONDS = 60;
const INVALID = 'This link is invalid or has expired. Ask for a new one.';

/** Runs the job after the HTTP answer is decided, so response time does not reveal whether an account exists. Errors are logged, never shown. */
export const fireAndForget = (log: (s: string) => void = console.error): Background => (job) => { void job().catch((e) => log(`Background job failed: ${(e as Error).message}`)); };

/** Whether verification is actually enforced for new sign-ups right now. */
export const verificationRequired = (settingOn: boolean, mailer: Pick<Mailer, 'configured'>) => settingOn && mailer.configured;

async function sendLink(repo: EmailVerifyRepo, mailer: Mailer, user: UserRecord, origin: string, now: Date) {
  const token = newSessionToken();
  await repo.createToken({ userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + VERIFY_LINK_HOURS * 3_600_000) });
  const link = `${origin.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(token)}`;
  await mailer.send({ to: user.email, subject: 'Confirm your SkillBridge email address', text: `Hi ${user.fullName},\n\nWelcome to SkillBridge. Confirm your email address to finish creating your account (the link works for ${VERIFY_LINK_HOURS} hours):\n${link}\n\nIf you did not create this account, ignore this email and nothing will happen.` });
}

/** After sign-up: send the first link. A delivery failure is logged; the person can ask for a new link from the login page. */
export async function startVerification(repo: EmailVerifyRepo, mailer: Mailer, user: UserRecord, origin: string, opts: Opts = {}) {
  const log = opts.log ?? console.error;
  try { await sendLink(repo, mailer, user, origin, opts.now ?? new Date()); return { sent: true }; }
  catch (e) { log(`Verification email failed for ${user.id}: ${(e as Error).message}`); return { sent: false }; }
}

export async function checkVerifyToken(repo: EmailVerifyRepo, raw: string, opts: Opts = {}) {
  const t = await repo.findToken(hashToken(raw));
  return !!t && !t.usedAt && t.expiresAt > (opts.now ?? new Date());
}

export async function verifyEmail(repo: EmailVerifyRepo, raw: string, opts: Opts = {}) {
  const now = opts.now ?? new Date();
  const t = await repo.findToken(hashToken(raw));
  if (!t || t.usedAt || t.expiresAt <= now) throw new AppError(400, INVALID);
  if (!(await repo.consumeToken(t.id, t.userId, now))) throw new AppError(400, INVALID);
  await repo.audit({ actorId: t.userId, action: 'user.email_verified', targetType: 'User', targetId: t.userId });
  return { ok: true };
}

/** Always answers the same way. A new link is created only for an active, still-unverified account, at most once per cooldown. */
export async function resendVerification(repo: EmailVerifyRepo, mailer: Mailer, email: string, origin: string, opts: Opts = {}) {
  if (!mailer.configured) return { emailed: false };
  const now = opts.now ?? new Date(); const log = opts.log ?? console.error;
  const user = await repo.findUserByEmail(email);
  if (user && user.status === 'ACTIVE' && user.mustVerifyEmail && !user.emailVerifiedAt) {
    const run = async () => {
      const last = await repo.latestTokenAt(user.id);
      if (last && now.getTime() - last.getTime() < RESEND_COOLDOWN_SECONDS * 1000) return;
      try { await sendLink(repo, mailer, user, origin, now); } catch (e) { log(`Verification email failed for ${user.id}: ${(e as Error).message}`); }
    };
    await (opts.background ?? fireAndForget(log))(run);
  }
  return { emailed: true };
}
