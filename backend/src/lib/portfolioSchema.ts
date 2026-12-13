import { z } from 'zod';
import { optText, optUrl } from './validation';

export const RESERVED_SLUGS = ['me', 'new', 'edit', 'public', 'admin', 'api', 'student', 'employer', 'settings', 'skillbridge', 'support'];
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
export const MAX_PROJECTS = 12;
export const MAX_FEATURED = 3;
export const MAX_SKILLS = 40;

const slug = z.string().trim().toLowerCase().regex(SLUG_RE, 'Use 3 to 40 lowercase letters, numbers or hyphens (no hyphen at the start or end).')
  .refine((s) => !RESERVED_SLUGS.includes(s), 'That address is reserved. Please pick another.').refine((s) => !s.includes('--'), 'Avoid double hyphens.');

export const portfolioSettingsSchema = z.object({
  title: z.string().trim().min(3, 'Give your portfolio a title (at least 3 characters).').max(80),
  about: optText(1500), slug, isPublic: z.boolean(), showSkills: z.boolean(), showCertificates: z.boolean(),
}).partial();

const tech = z.array(z.string().trim().min(1).max(30)).max(12, 'Use at most 12 technologies.').default([]);
export const projectCreateSchema = z.object({
  title: z.string().trim().min(3, 'Give the project a title (at least 3 characters).').max(100),
  description: z.string().trim().min(20, 'Describe the project in at least 20 characters.').max(2000),
  techStack: tech, imageUrl: optUrl, liveUrl: optUrl, repoUrl: optUrl, role: optText(60), featured: z.boolean().optional(),
});
export const projectUpdateSchema = projectCreateSchema.partial();
export const reorderSchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(MAX_PROJECTS) });

export const skillsInputSchema = z.object({
  skills: z.array(z.object({ name: z.string().trim().min(1, 'Enter a skill name.').max(40), level: z.number().int().min(1).max(5) })).max(MAX_SKILLS, `You can list at most ${MAX_SKILLS} skills.`),
});

export const showcaseQuerySchema = z.object({
  q: z.string().trim().max(80).optional(), tech: z.string().trim().max(30).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1), pageSize: z.coerce.number().int().min(1).max(30).default(12),
});
export type ShowcaseQuery = z.infer<typeof showcaseQuerySchema>;
