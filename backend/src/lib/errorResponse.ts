// Turns any thrown value into the HTTP status and JSON body the client receives. Dependency-free so it can be tested without Express.
// Rule: a client mistake is never reported as a server fault, and internal details are never sent to the client.
import { ZodError } from 'zod';
import { AppError } from './errors';

export interface ErrorReply { status: number; body: Record<string, unknown>; log: boolean }

export function errorResponse(err: unknown): ErrorReply {
  if (err instanceof ZodError) return { status: 400, body: { error: 'Please fix the highlighted fields.', fields: err.flatten().fieldErrors }, log: false };
  if (err instanceof AppError) return { status: err.status, body: { error: err.message, fields: err.fields, code: err.code }, log: err.status >= 500 };
  const e = err as { type?: unknown; status?: unknown; statusCode?: unknown; code?: unknown } | null;
  // Express's body parser reports client mistakes with a `type`: unreadable JSON, a body that is too large, a wrong charset, an aborted upload.
  if (e && typeof e.type === 'string') {
    if (e.type === 'entity.parse.failed') return { status: 400, body: { error: 'The request body is not valid JSON.' }, log: false };
    if (e.type === 'entity.too.large') return { status: 413, body: { error: 'The request is too large.' }, log: false };
    if (e.type.startsWith('encoding.') || e.type === 'charset.unsupported' || e.type === 'request.aborted' || e.type === 'request.size.invalid') return { status: 400, body: { error: 'The request could not be read.' }, log: false };
  }
  // A database unique-constraint race that no service caught: the honest answer is "conflict", not "server error".
  if (e && e.code === 'P2002') return { status: 409, body: { error: 'That already exists.' }, log: true };
  return { status: 500, body: { error: 'Internal server error' }, log: true };
}

// A friendly explanation for the two start-up failures people actually hit.
export function listenErrorMessage(err: unknown, port: number): string | null {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'EADDRINUSE') return `Port ${port} is already in use, probably by another copy of the SkillBridge backend. Close that window (or change PORT in backend/.env) and start again.`;
  if (code === 'EACCES') return `Windows would not let the backend use port ${port}. Choose another PORT in backend/.env (for example 4001).`;
  return null;
}
