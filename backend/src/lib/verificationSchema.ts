import { z } from 'zod';

export const verificationSubmitSchema = z.object({
  message: z.string().trim().min(30, 'Tell the reviewer how to confirm your company (at least 30 characters).').max(1000, 'Keep it under 1000 characters.'),
});
const reason = (min: number) => z.string().trim().min(min, `Explain the decision in at least ${min} characters. The employer will see it.`).max(500);
// An approval needs no explanation; a refusal does, because the employer sees it and can fix the problem.
export const verificationDecisionSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('APPROVE'), note: z.string().trim().max(500).optional().transform((v) => (v ? v : null)) }),
  z.object({ decision: z.literal('REJECT'), note: reason(10) }),
]);
export const verificationNoteSchema = z.object({ note: reason(10) }); // revoke, and grant-without-request
export const employerListQuerySchema = z.object({
  verified: z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? undefined : v === 'true')), q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(15),
});
export const verificationListQuerySchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'REVOKED']).optional(), q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(15),
});
