// Real numbers and site-wide settings from the backend, fetched once and shared. Nothing here is invented:
// if the request fails the UI shows nothing rather than a made-up figure.
import { api } from './api';

export interface PublicStats { learners: number; courses: number; lessons: number; openOpportunities: number; certificates: number; assessments: number; generatedAt: string }
export interface SiteSettings { announcement: string; studentRegistration: boolean; employerRegistration: boolean; contactForm: boolean; passwordResetEmail: boolean }

export function sharedLoader<T>(fetcher: () => Promise<T>) {
  let p: Promise<T> | null = null;
  return {
    load: () => (p ??= fetcher().catch((e) => { p = null; throw e; })), // failures are not cached, so a retry can succeed
    reset: () => { p = null; },
  };
}
export const publicStatsLoader = sharedLoader(() => api<PublicStats>('/public/stats'));
export const siteSettingsLoader = sharedLoader(() => api<SiteSettings>('/public/settings'));

export const statTiles = (s: PublicStats) => [
  { value: s.learners, label: s.learners === 1 ? 'Registered learner' : 'Registered learners' },
  { value: s.courses, label: s.courses === 1 ? 'Learning path' : 'Learning paths' },
  { value: s.assessments, label: s.assessments === 1 ? 'Skill assessment' : 'Skill assessments' },
  { value: s.openOpportunities, label: s.openOpportunities === 1 ? 'Open opportunity' : 'Open opportunities' },
];
