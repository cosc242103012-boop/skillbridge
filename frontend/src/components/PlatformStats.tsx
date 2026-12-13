import { CountUp } from './Reveal';
import { Skeleton } from './Skeleton';
import { statTiles } from '../lib/publicStats';
import { usePublicStats } from '../lib/useShared';

// Live counts from the database. While loading a skeleton is shown; if the request fails nothing is shown (never a made-up figure).
export default function PlatformStats({ compact = false }: { compact?: boolean }) {
  const { data, failed, loading } = usePublicStats();
  if (failed) return null;
  const tiles = data ? statTiles(data) : [];
  return (
    <div className={`glass grid grid-cols-2 gap-4 md:grid-cols-4 ${compact ? 'p-5' : 'gap-6 p-8'}`} aria-label="Live platform numbers">
      {loading && [0, 1, 2, 3].map((i) => <Skeleton key={i} className={compact ? 'h-14' : 'h-16'} />)}
      {tiles.map((s) => (
        <div key={s.label} className="text-center">
          <div className={`font-display font-bold ${compact ? 'text-2xl md:text-3xl' : 'text-4xl'}`}><CountUp to={s.value} /></div>
          <div className={`mt-1 text-[var(--muted)] ${compact ? 'text-xs md:text-sm' : 'text-sm'}`}>{s.label}</div>
        </div>
      ))}
    </div>
  );
}
