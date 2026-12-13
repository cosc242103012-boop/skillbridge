// Platform settings stored in the existing PlatformSetting key/value table. Typed, validated and audited.
import { z } from 'zod';
import { AppError } from '../lib/errors';
import type { AuditEntry } from './adminUserService';

export interface PlatformSettings { studentRegistration: boolean; employerRegistration: boolean; contactForm: boolean; requireEmailVerification: boolean; announcement: string }
export const SETTING_KEYS: Record<keyof PlatformSettings, string> = {
  studentRegistration: 'registration.students', employerRegistration: 'registration.employers', contactForm: 'contact.enabled', requireEmailVerification: 'registration.emailVerification', announcement: 'site.announcement',
};
export const SETTING_DEFAULTS: PlatformSettings = { studentRegistration: true, employerRegistration: true, contactForm: true, requireEmailVerification: false, announcement: '' };
export const settingsInputSchema = z.object({
  studentRegistration: z.boolean(), employerRegistration: z.boolean(), contactForm: z.boolean(), requireEmailVerification: z.boolean(),
  announcement: z.string().trim().max(240, 'Keep the announcement under 240 characters.'),
});
export interface AuditRow { id: string; action: string; actorName: string | null; targetType: string | null; targetId: string | null; detail: string | null; createdAt: Date }
export interface SettingsRepo {
  getAll(): Promise<Record<string, string>>;
  setMany(entries: Record<string, string>): Promise<void>;
  audit(e: AuditEntry): Promise<void>;
  recentAudit(limit: number): Promise<AuditRow[]>;
}

const bool = (v: string | undefined, d: boolean) => (v === 'true' ? true : v === 'false' ? false : d);

export async function getSettings(repo: Pick<SettingsRepo, 'getAll'>): Promise<PlatformSettings> {
  const all = await repo.getAll();
  return {
    studentRegistration: bool(all[SETTING_KEYS.studentRegistration], SETTING_DEFAULTS.studentRegistration),
    employerRegistration: bool(all[SETTING_KEYS.employerRegistration], SETTING_DEFAULTS.employerRegistration),
    contactForm: bool(all[SETTING_KEYS.contactForm], SETTING_DEFAULTS.contactForm),
    requireEmailVerification: bool(all[SETTING_KEYS.requireEmailVerification], SETTING_DEFAULTS.requireEmailVerification),
    announcement: all[SETTING_KEYS.announcement] ?? SETTING_DEFAULTS.announcement,
  };
}

export async function updateSettings(repo: SettingsRepo, actorId: string, input: PlatformSettings) {
  const before = await getSettings(repo);
  await repo.setMany(Object.fromEntries((Object.keys(SETTING_KEYS) as (keyof PlatformSettings)[]).map((k) => [SETTING_KEYS[k], String(input[k])])));
  const changed = (Object.keys(SETTING_KEYS) as (keyof PlatformSettings)[]).filter((k) => before[k] !== input[k]);
  if (changed.length) await repo.audit({ actorId, action: 'settings.update', detail: changed.join(', ') });
  return { settings: input, changed };
}

/** Throws the message a visitor sees when registration for their role is switched off. */
export function assertRegistrationOpen(s: PlatformSettings, role: 'STUDENT' | 'EMPLOYER') {
  if (role === 'STUDENT' && !s.studentRegistration) throw new AppError(403, 'New student sign-ups are paused right now. Please check back soon.');
  if (role === 'EMPLOYER' && !s.employerRegistration) throw new AppError(403, 'New employer sign-ups are paused right now. Please contact us.');
}

/** What each role can do, taken from the permission rules the routes enforce. Shown read-only in Settings & roles. */
export const ROLE_MATRIX: { role: 'STUDENT' | 'EMPLOYER' | 'ADMIN'; label: string; can: string[]; cannot: string[] }[] = [
  { role: 'STUDENT', label: 'Student', can: ['Take courses, quizzes and skill assessments', 'Earn and download certificates', 'Build a portfolio and publish projects', 'Apply to jobs and internships', 'Use the AI career assistant and recommendations', 'Opt in to employer candidate search'], cannot: ['Post listings', 'See other students\' private data', 'Access any admin page'] },
  { role: 'EMPLOYER', label: 'Employer', can: ['Post and manage own jobs and internships', 'Review applicants for own listings', 'Search consenting students and send capped invitations (after verification)', 'Request company verification'], cannot: ['See other employers\' listings or applicants', 'Edit courses or users', 'Access any admin page'] },
  { role: 'ADMIN', label: 'Administrator', can: ['Create users, change roles, suspend accounts, issue password-reset links', 'Manage courses, lessons, assessments and certificates', 'Verify employers and moderate listings', 'Read reports, export CSV, change platform settings'], cannot: ['Change their own role or status', 'Remove the last active administrator'] },
];
