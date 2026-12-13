import { z } from 'zod';

export const MAX_SEARCH_PAGE = 20;            // with 24 per page an employer can page through at most 480 profiles of one search
export const INVITE_COOLDOWN_DAYS = 14;       // one invitation per student per employer in this period
export const MAX_INVITES_PER_DAY = 20;        // per employer

const csv = (max: number, len: number) => z.preprocess((v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : v), z.array(z.string().max(len)).max(max, `Search for at most ${max} skills at a time.`)).default([]);
const bool = (def: boolean) => z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? def : v === 'true'));

export const candidateQuerySchema = z.object({
  q: z.string().trim().max(80).optional(), skills: csv(8, 40), minLevel: z.coerce.number().int().min(1).max(5).optional(),
  assessedOnly: bool(false), openToWork: bool(true),
  location: z.string().trim().max(80).optional(), education: z.string().trim().max(80).optional(),
  listingId: z.string().trim().max(40).optional(), sort: z.enum(['relevance', 'recent']).default('relevance'),
  page: z.coerce.number().int().min(1).max(MAX_SEARCH_PAGE).default(1), pageSize: z.coerce.number().int().min(1).max(24).default(12),
});
export type CandidateQuery = z.infer<typeof candidateQuerySchema>;

export const inviteInputSchema = z.object({
  message: z.string().trim().min(20, 'Write at least 20 characters so the student knows why you are reaching out.').max(800, 'Keep the message under 800 characters.'),
  listingId: z.string().trim().max(40).optional().transform((v) => (v ? v : undefined)),
});
export const saveCandidateSchema = z.object({ note: z.string().trim().max(300).optional().transform((v) => (v ? v : null)) });
export const inviteStatusSchema = z.object({ status: z.enum(['SEEN', 'DISMISSED']) });
export const discoverabilitySchema = z.object({ discoverable: z.boolean().optional(), openToWork: z.boolean().optional() }).refine((v) => v.discoverable !== undefined || v.openToWork !== undefined, 'Nothing to change.');
