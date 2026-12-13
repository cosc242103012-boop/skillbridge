// Admin user management and password reset. Framework-independent: the database is reached only through AdminUserRepo.
// Design: nobody ever types or sees another person's password. Creating an account, or resetting one, produces a
// ONE-TIME LINK (the raw token is shown once; only its SHA-256 hash is stored). Using it sets the password, ends every
// session and clears login lockouts.
import { AppError } from '../lib/errors';
import { hashPassword, hashToken, newSessionToken } from '../lib/crypto';
import type { Mailer } from '../lib/mailer';
import type { AdminCreateUserInput } from '../lib/validation';
import type { AuthUser, NewUser, Role, UserRecord } from './authService';
import { fireAndForget, type Background } from './emailVerificationService';

export interface AuditEntry { actorId: string | null; action: string; targetType?: string; targetId?: string; detail?: string }
export interface ResetTokenRecord { id: string; userId: string; expiresAt: Date; usedAt: Date | null; user: UserRecord }
export interface AdminUserRepo {
  findById(id: string): Promise<UserRecord | null>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  createUser(d: NewUser): Promise<UserRecord>;
  setRole(id: string, role: Role): Promise<void>;
  countActiveAdmins(): Promise<number>;
  revokeSessions(userId: string): Promise<void>;
  createResetToken(t: { userId: string; tokenHash: string; expiresAt: Date; createdById: string | null }): Promise<void>;
  findResetToken(tokenHash: string): Promise<ResetTokenRecord | null>;
  /** Atomic: succeeds only if the token is still unused. Also sets the password, clears lockout and deletes all sessions. */
  consumeResetToken(tokenId: string, userId: string, passwordHash: string, now: Date): Promise<boolean>;
  audit(e: AuditEntry): Promise<void>;
}
export interface Clock { now?: Date }
const HOUR = 3_600_000;
export const SETUP_LINK_HOURS = 72, RESET_LINK_HOURS = 24, SELF_SERVICE_HOURS = 1;
const INVALID_LINK = 'This link is invalid or has expired. Ask for a new one.';
const brief = (u: UserRecord) => ({ id: u.id, email: u.email, fullName: u.fullName, role: u.role });

async function issueToken(repo: AdminUserRepo, userId: string, hours: number, createdById: string | null, now: Date) {
  const token = newSessionToken();
  const expiresAt = new Date(now.getTime() + hours * HOUR);
  await repo.createResetToken({ userId, tokenHash: hashToken(token), expiresAt, createdById });
  return { token, expiresAt };
}

export async function adminCreateUser(repo: AdminUserRepo, actor: AuthUser, input: AdminCreateUserInput, opts: Clock = {}) {
  if (await repo.findUserByEmail(input.email)) throw new AppError(409, 'An account with this email already exists.', { email: ['An account with this email already exists.'] });
  // An unusable random password: the person sets their own through the one-time link.
  const passwordHash = await hashPassword(newSessionToken());
  const user = await repo.createUser({ email: input.email, fullName: input.fullName, role: input.role, passwordHash, companyName: input.role === 'EMPLOYER' ? input.companyName : undefined });
  const link = await issueToken(repo, user.id, SETUP_LINK_HOURS, actor.id, opts.now ?? new Date());
  await repo.audit({ actorId: actor.id, action: 'user.create', targetType: 'User', targetId: user.id, detail: `${user.role} ${user.email}` });
  return { user: brief(user), setupToken: link.token, expiresAt: link.expiresAt };
}

export async function adminChangeRole(repo: AdminUserRepo, actor: AuthUser, targetId: string, role: Role) {
  if (targetId === actor.id) throw new AppError(400, 'You cannot change your own role.');
  const target = await repo.findById(targetId);
  if (!target) throw new AppError(404, 'User not found.');
  if (target.role === role) throw new AppError(409, `This user is already ${role.toLowerCase()}.`);
  if (target.role !== 'ADMIN' && role !== 'ADMIN') throw new AppError(409, 'Switching between student and employer is not supported because their data is different. Create a new account instead.');
  if (target.role === 'ADMIN' && (await repo.countActiveAdmins()) <= 1) throw new AppError(409, 'There must always be at least one active administrator.');
  const previous = target.role; // captured before the write; repos may hand back live objects
  await repo.setRole(targetId, role);
  await repo.revokeSessions(targetId); // the new role applies from the next sign-in
  await repo.audit({ actorId: actor.id, action: 'user.role', targetType: 'User', targetId, detail: `${previous} -> ${role}` });
  return { user: { ...brief(target), role } };
}

export async function adminIssueResetLink(repo: AdminUserRepo, actor: AuthUser, targetId: string, opts: Clock = {}) {
  const target = await repo.findById(targetId);
  if (!target) throw new AppError(404, 'User not found.');
  const link = await issueToken(repo, targetId, RESET_LINK_HOURS, actor.id, opts.now ?? new Date());
  await repo.audit({ actorId: actor.id, action: 'user.reset_link', targetType: 'User', targetId, detail: target.email });
  return { user: brief(target), token: link.token, expiresAt: link.expiresAt };
}

/** Self-service. Always answers the same way so it cannot be used to discover which emails have accounts. */
export async function requestPasswordReset(repo: AdminUserRepo, mailer: Mailer, email: string, origin: string, opts: Clock & { background?: Background } = {}, log: (s: string) => void = console.error) {
  if (!mailer.configured) return { emailed: false };
  const user = await repo.findUserByEmail(email);
  if (user && user.status === 'ACTIVE') {
    // Token creation and sending happen AFTER the answer is decided (in the background), so response time is the same for known and unknown emails.
    const job = async () => {
      try {
        const { token } = await issueToken(repo, user.id, SELF_SERVICE_HOURS, null, opts.now ?? new Date());
        const link = `${origin.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
        await mailer.send({ to: user.email, subject: 'Reset your SkillBridge password', text: `Hi ${user.fullName},\n\nUse this link within ${SELF_SERVICE_HOURS} hour to choose a new password:\n${link}\n\nIf you did not ask for this, ignore this email; your password has not changed.` });
      } catch (e) { log(`Password reset email failed: ${(e as Error).message}`); }
    };
    await (opts.background ?? fireAndForget(log))(job);
  }
  return { emailed: true };
}

export async function checkResetToken(repo: AdminUserRepo, rawToken: string, opts: Clock = {}): Promise<boolean> {
  const t = await repo.findResetToken(hashToken(rawToken));
  return !!t && !t.usedAt && t.expiresAt > (opts.now ?? new Date()) && t.user.status !== 'SUSPENDED';
}

export async function resetPassword(repo: AdminUserRepo, rawToken: string, newPassword: string, opts: Clock = {}) {
  const now = opts.now ?? new Date();
  const t = await repo.findResetToken(hashToken(rawToken));
  if (!t || t.usedAt || t.expiresAt <= now || t.user.status === 'SUSPENDED') throw new AppError(400, INVALID_LINK);
  const ok = await repo.consumeResetToken(t.id, t.userId, await hashPassword(newPassword), now);
  if (!ok) throw new AppError(400, INVALID_LINK);
  await repo.audit({ actorId: t.userId, action: 'user.password_reset', targetType: 'User', targetId: t.userId });
  return { ok: true };
}
