import { z } from 'zod';
import { assessmentContentSchema } from './assessmentSchema';

// New assessments start as drafts so nothing reaches students before an admin publishes it.
export const assessmentCreateSchema = assessmentContentSchema.extend({ status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT') });
// The address (slug) is part of public links and of the recommender's links, so it cannot be edited; status has its own endpoint.
export const assessmentUpdateSchema = assessmentContentSchema.omit({ slug: true, status: true });
export const assessmentStatusSchema = z.object({ status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']) });
/** Question ids sent by the editor, in the same order as `questions`; null for a new question. Read before validation because the question schema drops unknown keys. */
export function questionIdsFrom(body: unknown): (string | null)[] | undefined {
  const qs = (body as { questions?: unknown })?.questions;
  return Array.isArray(qs) ? qs.map((q) => (typeof (q as { id?: unknown })?.id === 'string' && (q as { id: string }).id.length <= 40 ? (q as { id: string }).id : null)) : undefined;
}
