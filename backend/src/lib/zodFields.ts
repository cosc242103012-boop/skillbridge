import { z } from 'zod';
import { AppError } from './errors';
/** Validation messages keyed by their full path ("questions.3.options"), so an editor can show each message next to the right input. */
export function zodFields(err: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const i of err.issues) { const k = i.path.join('.') || '_'; (out[k] ??= []).push(i.message); }
  return out;
}
export function parseWithPaths<T extends z.ZodTypeAny>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw new AppError(400, 'Please fix the highlighted fields.', zodFields(r.error));
  return r.data;
}
