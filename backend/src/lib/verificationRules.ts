// Pure rules for employer verification. A human admin always decides; these rules only prepare the evidence and protect the badge.
import { isHttpUrl } from './urls';

export const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'icloud.com', 'me.com',
  'aol.com', 'proton.me', 'protonmail.com', 'mail.com', 'gmx.com', 'gmx.net', 'yandex.com', 'zoho.com', 'qq.com', '163.com',
]);
export const MAX_SUBMISSIONS_PER_30_DAYS = 3;
export const MIN_DESCRIPTION_FOR_VERIFICATION = 40;

export const emailDomain = (email: string): string => (email.split('@')[1] ?? '').trim().toLowerCase();
/** "https://www.Acme.com/about" -> "acme.com"; null when it is not an http(s) address. */
export function websiteHost(url: string | null | undefined): string | null {
  if (!url || !isHttpUrl(url)) return null;
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return null; }
}

export interface DomainSignals { emailDomain: string; websiteHost: string | null; freeEmail: boolean; domainMatches: boolean }
/** Evidence shown to the reviewing admin. "domainMatches" means the contact email belongs to the company's own website domain (or a sub-domain of it). */
export function domainSignals(email: string, website: string | null | undefined): DomainSignals {
  const d = emailDomain(email); const h = websiteHost(website);
  const free = FREE_EMAIL_DOMAINS.has(d);
  const matches = !!h && !free && !!d && (d === h || d.endsWith(`.${h}`) || h.endsWith(`.${d}`));
  return { emailDomain: d, websiteHost: h, freeEmail: free, domainMatches: matches };
}

export interface ProfileFacts { companyName: string; website: string | null; description: string | null }
/** What a company profile must contain before a verification request makes sense. */
export function verificationReadiness(p: ProfileFacts): { ready: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!p.companyName || p.companyName.trim().length < 2) missing.push('company name');
  if (!websiteHost(p.website)) missing.push('company website (a full https:// address)');
  if (!p.description || p.description.trim().length < MIN_DESCRIPTION_FOR_VERIFICATION) missing.push(`company description (at least ${MIN_DESCRIPTION_FOR_VERIFICATION} characters)`);
  return { ready: missing.length === 0, missing };
}

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
/** A verified badge belongs to a specific company name and website; changing either one means a human must look again. */
export function profileChangeResetsVerification(before: { companyName: string; website: string | null }, patch: { companyName?: string; website?: string | null }): boolean {
  if (patch.companyName !== undefined && norm(patch.companyName) !== norm(before.companyName)) return true;
  if (patch.website !== undefined && websiteHost(patch.website) !== websiteHost(before.website)) return true;
  return false;
}
