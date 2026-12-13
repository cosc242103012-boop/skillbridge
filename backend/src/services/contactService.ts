// Public contact form. Messages are stored (never only emailed) so none is lost, and every admin is notified.
import { AppError } from '../lib/errors';
import type { ContactInput } from '../lib/validation';
import type { PlatformSettings } from './settingsService';

export type ContactStatus = 'NEW' | 'READ' | 'HANDLED';
export interface ContactRow { id: string; name: string; email: string; subject: string; message: string; status: ContactStatus; createdAt: Date; handledAt: Date | null }
export interface ContactRepo {
  create(d: { name: string; email: string; subject: string; message: string }): Promise<{ id: string }>;
  adminIds(): Promise<string[]>;
  notify(userId: string, n: { type: 'SYSTEM'; title: string; body: string; link: string }): Promise<void>;
  list(f: { status?: ContactStatus; page: number; pageSize: number }): Promise<{ items: ContactRow[]; total: number }>;
  setStatus(id: string, status: ContactStatus, byId: string): Promise<boolean>;
  countNew(): Promise<number>;
}

export async function submitContact(repo: ContactRepo, settings: Pick<PlatformSettings, 'contactForm'>, input: ContactInput) {
  if (!settings.contactForm) throw new AppError(503, 'The contact form is switched off at the moment. Please try again later.');
  if (input.website && input.website.trim() !== '') return { ok: true as const }; // honeypot hit: look successful, store nothing
  const { id } = await repo.create({ name: input.name, email: input.email, subject: input.subject, message: input.message });
  for (const adminId of await repo.adminIds()) await repo.notify(adminId, { type: 'SYSTEM', title: 'New contact message', body: `${input.name}: ${input.subject}`.slice(0, 200), link: '/admin#messages' });
  return { ok: true as const, id };
}

export async function setContactStatus(repo: ContactRepo, id: string, status: ContactStatus, adminId: string) {
  if (!(await repo.setStatus(id, status, adminId))) throw new AppError(404, 'Message not found.');
  return { ok: true };
}
