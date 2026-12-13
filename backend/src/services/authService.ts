// Framework-independent authentication logic. The database is reached only through AuthRepo,
// so the same code runs against Prisma in production and an in-memory repo in tests.
import { AppError } from '../lib/errors';
import { hashPassword, hashToken, newSessionToken, verifyPassword } from '../lib/crypto';
import type { LoginInput, RegisterInput } from '../lib/validation';

export type Role = 'STUDENT' | 'EMPLOYER' | 'ADMIN';
export type Status = 'ACTIVE' | 'SUSPENDED' | 'PENDING';
export interface AuthUser { id: string; email: string; fullName: string; role: Role }
export interface UserRecord extends AuthUser { passwordHash: string; status: Status; failedLogins: number; lockedUntil: Date | null; mustVerifyEmail: boolean; emailVerifiedAt: Date | null }
export interface NewUser { email: string; passwordHash: string; fullName: string; role: Role; companyName?: string; mustVerifyEmail?: boolean }
export interface SessionRecord { userId: string; expiresAt: Date; user: UserRecord }

export interface AuthRepo {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  createUser(data: NewUser): Promise<UserRecord>;
  recordLoginFailure(userId: string, failedLogins: number, lockedUntil: Date | null): Promise<void>;
  recordLoginSuccess(userId: string): Promise<void>;
  createSession(s: { userId: string; tokenHash: string; expiresAt: Date; userAgent?: string }): Promise<void>;
  findSession(tokenHash: string): Promise<SessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
}

export interface AuthConfig { sessionTtlDays: number; maxFailedLogins: number; lockMinutes: number; now: () => Date }
export const defaultConfig = (sessionTtlDays = 7): AuthConfig => ({ sessionTtlDays, maxFailedLogins: 5, lockMinutes: 15, now: () => new Date() });

const publicUser = (u: UserRecord): AuthUser => ({ id: u.id, email: u.email, fullName: u.fullName, role: u.role });
const GENERIC = 'Invalid email or password.';
let dummyHash: Promise<string> | null = null; // used to keep timing similar when the email is unknown

async function startSession(repo: AuthRepo, cfg: AuthConfig, userId: string, userAgent?: string) {
  const token = newSessionToken();
  const expiresAt = new Date(cfg.now().getTime() + cfg.sessionTtlDays * 86_400_000);
  await repo.createSession({ userId, tokenHash: hashToken(token), expiresAt, userAgent });
  return { token, expiresAt };
}

/** Creates the account only (no session). `mustVerifyEmail` flags accounts that cannot sign in until the email link is used. */
export async function createAccount(repo: AuthRepo, input: RegisterInput, mustVerifyEmail = false) {
  if (await repo.findUserByEmail(input.email)) throw new AppError(409, 'An account with this email already exists.', { email: ['An account with this email already exists.'] });
  const passwordHash = await hashPassword(input.password);
  return repo.createUser({ email: input.email, passwordHash, fullName: input.fullName, role: input.role, companyName: input.role === 'EMPLOYER' ? input.companyName : undefined, mustVerifyEmail });
}

export async function register(repo: AuthRepo, cfg: AuthConfig, input: RegisterInput, userAgent?: string) {
  const user = await createAccount(repo, input);
  const session = await startSession(repo, cfg, user.id, userAgent);
  return { user: publicUser(user), ...session };
}

export async function login(repo: AuthRepo, cfg: AuthConfig, input: LoginInput, allowedRoles: Role[], userAgent?: string) {
  const user = await repo.findUserByEmail(input.email);
  if (!user) {
    dummyHash ??= hashPassword('not-a-real-password-0');
    await verifyPassword(input.password, await dummyHash);
    throw new AppError(401, GENERIC);
  }
  const now = cfg.now();
  if (user.lockedUntil && user.lockedUntil > now) throw new AppError(429, 'Too many failed attempts. Try again in a few minutes.');
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) {
    const failed = user.failedLogins + 1;
    const lock = failed >= cfg.maxFailedLogins ? new Date(now.getTime() + cfg.lockMinutes * 60_000) : null;
    await repo.recordLoginFailure(user.id, lock ? 0 : failed, lock);
    throw new AppError(401, GENERIC);
  }
  if (!allowedRoles.includes(user.role)) throw new AppError(401, GENERIC); // never reveal that the account exists with another role
  if (user.status !== 'ACTIVE') throw new AppError(403, 'This account is not active. Contact support.');
  // Checked only AFTER the password is right, so it cannot be used to discover which emails have accounts.
  if (user.mustVerifyEmail && !user.emailVerifiedAt) throw new AppError(403, 'Please confirm your email address first. Check your inbox, or ask for a new link.', undefined, 'EMAIL_NOT_VERIFIED');
  await repo.recordLoginSuccess(user.id);
  const session = await startSession(repo, cfg, user.id, userAgent);
  return { user: publicUser(user), ...session };
}

export async function resolveSession(repo: AuthRepo, cfg: AuthConfig, rawToken: string | undefined): Promise<AuthUser | null> {
  if (!rawToken || rawToken.length > 200) return null;
  const tokenHash = hashToken(rawToken);
  const s = await repo.findSession(tokenHash);
  if (!s) return null;
  if (s.expiresAt <= cfg.now()) { await repo.deleteSession(tokenHash); return null; }
  if (s.user.status !== 'ACTIVE') return null;
  return publicUser(s.user);
}

export const logout = (repo: AuthRepo, rawToken: string | undefined) => (rawToken ? repo.deleteSession(hashToken(rawToken)) : Promise.resolve());
