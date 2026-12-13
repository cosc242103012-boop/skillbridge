import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, SESSION_EXPIRED_EVENT } from '../lib/api';

export type Role = 'STUDENT' | 'EMPLOYER' | 'ADMIN';
export interface AuthUser { id: string; email: string; fullName: string; role: Role }
export interface RegisterPayload { role: 'STUDENT' | 'EMPLOYER'; fullName: string; email: string; password: string; companyName?: string }

interface Ctx {
  user: AuthUser | null; loading: boolean;
  login: (email: string, password: string, admin?: boolean) => Promise<AuthUser>;
  /** Resolves with the signed-in user, or with `verificationRequired` when the account must confirm its email first (no session yet). */
  register: (p: RegisterPayload) => Promise<{ user: AuthUser } | { verificationRequired: true; email: string; emailSent: boolean }>;
  logout: () => Promise<void>;
}
const AuthContext = createContext<Ctx | null>(null);
export const dashboardPath = (r: Role) => (r === 'ADMIN' ? '/admin' : r === 'EMPLOYER' ? '/employer' : '/student');

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api<{ user: AuthUser }>('/auth/me').then((r) => setUser(r.user)).catch((e) => { if (!(e instanceof ApiError) || e.status !== 401) console.warn(e); }).finally(() => setLoading(false));
  }, []);
  // Any API call that finds the session gone signs the user out locally, so protected pages redirect to log in instead of showing errors.
  useEffect(() => { const gone = () => setUser(null); window.addEventListener(SESSION_EXPIRED_EVENT, gone); return () => window.removeEventListener(SESSION_EXPIRED_EVENT, gone); }, []);
  const login = useCallback(async (email: string, password: string, admin = false) => {
    const r = await api<{ user: AuthUser }>(admin ? '/auth/admin/login' : '/auth/login', { method: 'POST', body: { email, password } });
    setUser(r.user); return r.user;
  }, []);
  const register = useCallback(async (p: RegisterPayload) => {
    const r = await api<{ user?: AuthUser; verificationRequired?: boolean; email?: string; emailSent?: boolean }>('/auth/register', { method: 'POST', body: p });
    if (r.verificationRequired) return { verificationRequired: true as const, email: r.email ?? p.email, emailSent: r.emailSent !== false };
    setUser(r.user!); return { user: r.user! };
  }, []);
  const logout = useCallback(async () => { try { await api('/auth/logout', { method: 'POST' }); } finally { setUser(null); } }, []);
  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() { const c = useContext(AuthContext); if (!c) throw new Error('useAuth must be used inside AuthProvider'); return c; }
