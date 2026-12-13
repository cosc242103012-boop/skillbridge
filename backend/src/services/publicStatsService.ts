// Real numbers for the public home page. Counted from the database (cached briefly); nothing here is invented.
export interface PublicCounts { learners: number; courses: number; lessons: number; openOpportunities: number; certificates: number; assessments: number }
export interface PublicStats extends PublicCounts { generatedAt: string }
export interface PublicStatsRepo { counts(): Promise<PublicCounts> }

export function createPublicStats(repo: PublicStatsRepo, ttlMs = 60_000, now: () => number = Date.now) {
  let cache: { at: number; value: PublicStats } | null = null;
  return {
    async get(): Promise<PublicStats> {
      if (cache && now() - cache.at < ttlMs) return cache.value;
      const value = { ...(await repo.counts()), generatedAt: new Date(now()).toISOString() };
      cache = { at: now(), value };
      return value;
    },
  };
}
