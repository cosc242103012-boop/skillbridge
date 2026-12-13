import { z } from 'zod';
import { optText } from './validation';

const list = (maxItems: number, maxLen: number) => z.array(z.string().trim().min(1).max(maxLen)).max(maxItems, `Use at most ${maxItems} items.`);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD.').refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), 'Enter a real date.');

const base = z.object({
  type: z.enum(['JOB', 'INTERNSHIP']),
  title: z.string().trim().min(5, 'Give the listing a clear title (at least 5 characters).').max(120),
  category: z.string().trim().min(2, 'Choose a category.').max(60),
  location: z.string().trim().min(2, 'Enter a location (or "Remote").').max(120),
  workMode: z.enum(['ONSITE', 'REMOTE', 'HYBRID']).default('ONSITE'),
  description: z.string().trim().min(50, 'Describe the role in at least 50 characters.').max(5000),
  requirements: list(15, 200).default([]),
  skills: list(15, 40).default([]),
  salaryRange: optText(80), stipend: optText(80),
  durationWeeks: z.number().int().min(1, 'Duration must be at least 1 week.').max(52).nullable().optional(),
  deadline: isoDate.nullable().optional(),
  status: z.enum(['DRAFT', 'OPEN']).default('OPEN'),
});

// Internships need a duration; jobs do not carry one. Shared by create (full) and update (partial, merged with the stored row before checking).
export function checkOpportunity(v: { type?: string; durationWeeks?: number | null }, ctx: z.RefinementCtx) {
  if (v.type === 'INTERNSHIP' && !v.durationWeeks) ctx.addIssue({ code: 'custom', path: ['durationWeeks'], message: 'Internships need a duration in weeks.' });
}
export const opportunityCreateSchema = base.superRefine(checkOpportunity);
// Status changes have their own endpoint (publish, close, reopen) so they can enforce the deadline and listing-limit rules.
export const opportunityPatchSchema = base.omit({ status: true }).partial();
export type OpportunityInput = z.infer<typeof opportunityCreateSchema>;

export const opportunityStatusSchema = z.object({ status: z.enum(['DRAFT', 'OPEN', 'CLOSED']) });

const upper = (v: unknown) => (typeof v === 'string' && v ? v.toUpperCase() : undefined);
export const opportunityQuerySchema = z.object({
  type: z.preprocess(upper, z.enum(['JOB', 'INTERNSHIP']).optional()),
  q: z.string().trim().max(80).optional(),
  category: z.string().trim().max(60).optional(),
  workMode: z.preprocess(upper, z.enum(['ONSITE', 'REMOTE', 'HYBRID']).optional()),
  location: z.string().trim().max(80).optional(),
  skill: z.string().trim().max(40).optional(),
  sort: z.enum(['newest', 'deadline', 'match']).default('newest'),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(30).default(10),
});
export type OpportunityQuery = z.infer<typeof opportunityQuerySchema>;

export const applicationInputSchema = z.object({
  coverLetter: z.string().trim().max(2000, 'Keep the note under 2000 characters.').optional().transform((v) => (v ? v : null)),
  sharePortfolio: z.boolean().default(false),
});
export const applicationStatusSchema = z.object({
  // SUBMITTED is accepted only so a note can be saved on a new application; the service refuses any move back to it.
  status: z.enum(['SUBMITTED', 'REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED']),
  employerNote: z.string().trim().max(1000).optional().transform((v) => (v ? v : null)),
});
export const applicantQuerySchema = z.object({
  status: z.preprocess(upper, z.enum(['SUBMITTED', 'REVIEWING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED', 'WITHDRAWN']).optional()),
  q: z.string().trim().max(80).optional(),
});
