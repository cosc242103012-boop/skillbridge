export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string[]>, public code?: string) { super(message); }
}

export const SESSION_EXPIRED_EVENT = 'sb:session-expired';
/** A 401 on an ordinary API call means the session ended (expired, signed out elsewhere, or the account was suspended). Login and
 *  registration answer 401 for a wrong password, which must stay an ordinary error on the form, so /auth/* is excluded. */
export const endsSession = (status: number, path: string) => status === 401 && !path.startsWith('/auth/');
/** The message to show. Server messages win; an empty or non-JSON failure from a dead backend/proxy gets a useful hint, not a blank "went wrong". */
export function errorMessage(status: number, data: { error?: unknown } | null): string {
  if (typeof data?.error === 'string' && data.error) return data.error;
  if (status === 413) return 'That is too large to send.';
  if (status === 429) return 'Too many requests. Wait a moment and try again.';
  if (status >= 500) return 'The server is not responding properly. Check that the backend is running, then try again.';
  return 'Something went wrong. Try again.';
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: opts.method ?? 'GET', credentials: 'include',
      headers: opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that the backend is running.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (endsSession(res.status, path) && typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    throw new ApiError(res.status, errorMessage(res.status, data), data?.fields, data?.code);
  }
  return data as T;
}
