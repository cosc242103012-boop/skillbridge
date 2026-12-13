import type { SkillMatch } from './opportunities';
export interface CandidateSkill { name: string; level: number; verified: boolean }
export interface Candidate {
  userId: string; fullName: string; headline: string | null; location: string | null; education: string | null; openToWork: boolean;
  skills: CandidateSkill[]; portfolioSlug: string | null; certificateCount: number; match: SkillMatch | null; saved: boolean; note?: string | null;
}
export interface CandidateDetail extends Candidate { bio: string | null; githubUrl: string | null; linkedinUrl: string | null; certificates: { certificateNo: string; courseTitle: string; issuedAt: string }[] }
export const LEVEL_NAMES = ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'] as const;
