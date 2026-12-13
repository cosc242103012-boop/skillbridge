import { z } from 'zod';
import { isHttpUrl } from './urls';

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254);
const password = z.string()
  .min(10, 'Password must be at least 10 characters.').max(128, 'Password must be at most 128 characters.')
  .regex(/[A-Za-z]/, 'Password must contain a letter.').regex(/[0-9]/, 'Password must contain a number.');
const fullName = z.string().trim().min(2, 'Enter your full name.').max(80);

export const registerSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('STUDENT'), email, password, fullName }),
  z.object({ role: z.literal('EMPLOYER'), email, password, fullName, companyName: z.string().trim().min(2, 'Enter your company name.').max(120) }),
]);
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password.').max(128) });
export type LoginInput = z.infer<typeof loginSchema>;

// Empty strings from forms become null so fields can be cleared.
export const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => (v === '' ? null : v));
export const optUrl = z.string().trim().max(300).refine((v) => v === '' || isHttpUrl(v), 'Enter a full URL starting with https://').optional().transform((v) => (v === '' ? null : v));

export const studentProfileSchema = z.object({
  headline: optText(120), bio: optText(1000), location: optText(120), education: optText(200),
  githubUrl: optUrl, linkedinUrl: optUrl, openToWork: z.boolean().optional(),
  discoverable: z.boolean().optional(), // opt in to being found by verified employers (Phase 7)
});
export const employerProfileSchema = z.object({
  companyName: z.string().trim().min(2).max(120).optional(), website: optUrl, industry: optText(120),
  companySize: optText(40), location: optText(120), description: optText(1500),
});
export const adminUserStatusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });
export const adminUsersQuerySchema = z.object({
  role: z.enum(['STUDENT', 'EMPLOYER', 'ADMIN']).optional(), q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
});

// ───────── Phase 9: admin user management, password reset, contact form ─────────
export const adminCreateUserSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('STUDENT'), email, fullName }),
  z.object({ role: z.literal('EMPLOYER'), email, fullName, companyName: z.string().trim().min(2, 'Enter the company name.').max(120) }),
  z.object({ role: z.literal('ADMIN'), email, fullName }),
]);
export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;
export const adminRoleSchema = z.object({ role: z.enum(['STUDENT', 'EMPLOYER', 'ADMIN']) });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ token: z.string().min(20, 'This link is not valid.').max(200), password });
export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(80),
  email,
  subject: z.string().trim().min(3, 'Enter a short subject.').max(120),
  message: z.string().trim().min(10, 'Write at least a sentence (10 characters).').max(2000, 'Keep the message under 2000 characters.'),
  website: z.string().max(200).optional(), // honeypot: real people never see or fill this field
});
export type ContactInput = z.infer<typeof contactSchema>;
export const verifyEmailSchema = z.object({ token: z.string().min(20, 'This link is not valid.').max(200) });
export const resendVerificationSchema = z.object({ email });
