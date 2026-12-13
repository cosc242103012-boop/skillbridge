// Dependency-free authentication/authorization middleware (structural types, no Express import).
import { resolveSession, type AuthConfig, type AuthRepo, type AuthUser, type Role } from '../services/authService';

export const SESSION_COOKIE = 'sb_session';
export interface ReqLike { cookies?: Record<string, string | undefined>; user?: AuthUser; method?: string; headers?: Record<string, string | string[] | undefined> }
export interface ResLike { status(code: number): ResLike; json(body: unknown): unknown }
type Next = (err?: unknown) => void;

export const hasRole = (user: AuthUser | undefined, roles: Role[]): boolean => !!user && roles.includes(user.role);

export function createAuth(repo: AuthRepo, cfg: AuthConfig) {
  const authenticate = async (req: ReqLike, _res: ResLike, next: Next) => {
    try { const u = await resolveSession(repo, cfg, req.cookies?.[SESSION_COOKIE]); if (u) req.user = u; next(); } catch (e) { next(e); }
  };
  const requireAuth = (req: ReqLike, res: ResLike, next: Next) => (req.user ? next() : void res.status(401).json({ error: 'Please log in to continue.' }));
  const requireRole = (...roles: Role[]) => (req: ReqLike, res: ResLike, next: Next) => {
    if (!req.user) return void res.status(401).json({ error: 'Please log in to continue.' });
    if (!hasRole(req.user, roles)) return void res.status(403).json({ error: 'You do not have access to this resource.' });
    next();
  };
  return { authenticate, requireAuth, requireRole };
}

// Origins the browser may legitimately use for this app. In development, localhost, 127.0.0.1 and [::1] are the same machine, so
// opening the app by either address works. In production only the exact CLIENT_ORIGIN is accepted.
export function allowedOrigins(clientOrigin: string, production = false): string[] {
  const base = clientOrigin.replace(/\/$/, ''); const out = new Set([base]);
  if (!production) {
    try {
      const u = new URL(base);
      if (['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) for (const h of ['localhost', '127.0.0.1', '[::1]']) out.add(`${u.protocol}//${h}${u.port ? ':' + u.port : ''}`);
    } catch { /* an invalid URL is rejected by the env schema before this runs */ }
  }
  return [...out];
}

// CSRF defence in addition to SameSite=Lax: state-changing requests must come from the app's own origin.
export function originGuard(allowed: string | string[]) {
  const list = Array.isArray(allowed) ? allowed : [allowed];
  return (req: ReqLike, res: ResLike, next: Next) => {
    const m = (req.method ?? 'GET').toUpperCase();
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return next();
    const origin = req.headers?.origin;
    if (typeof origin !== 'string' || !list.includes(origin)) return void res.status(403).json({ error: 'Request origin not allowed.' });
    next();
  };
}

export const sessionCookieOptions = (secure: boolean, expiresAt: Date) => ({ httpOnly: true, sameSite: 'lax' as const, secure, path: '/', expires: expiresAt });
