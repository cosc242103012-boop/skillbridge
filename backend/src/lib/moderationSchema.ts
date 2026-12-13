import { z } from 'zod';

export const REPORT_REASONS = ['SCAM', 'MISLEADING', 'DISCRIMINATORY', 'DUPLICATE', 'OTHER'] as const;
export const reportInputSchema = z.object({
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(500, 'Keep the details under 500 characters.').optional().transform((v) => (v ? v : null)),
}).superRefine((v, ctx) => { if (v.reason === 'OTHER' && (!v.details || v.details.length < 10)) ctx.addIssue({ code: 'custom', path: ['details'], message: 'Tell us what is wrong (at least 10 characters).' }); });

const note = (min: number) => z.string().trim().min(min, `Explain the action in at least ${min} characters. The employer will see it.`).max(500);
// Removing or closing someone's listing always needs a stated reason; restoring does not.
export const moderationActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('REMOVE'), note: note(10) }),
  z.object({ action: z.literal('CLOSE'), note: note(10) }),
  z.object({ action: z.literal('RESTORE'), note: z.string().trim().max(500).optional().transform((v) => (v ? v : null)) }),
]);
export const resolveReportsSchema = z.object({ resolution: z.literal('DISMISSED') }); // acting on a listing resolves its reports as ACTIONED automatically

export const adminListingQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  type: z.enum(['JOB', 'INTERNSHIP']).optional(), status: z.enum(['DRAFT', 'OPEN', 'CLOSED']).optional(),
  moderation: z.enum(['CLEAR', 'REMOVED']).optional(),
  reported: z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? undefined : v === 'true')),
  page: z.coerce.number().int().min(1).max(500).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(15),
});
export type AdminListingQuery = z.infer<typeof adminListingQuerySchema>;
