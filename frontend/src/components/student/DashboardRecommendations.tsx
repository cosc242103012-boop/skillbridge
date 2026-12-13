import { Link } from 'react-router-dom';
import { Skeleton } from '../Skeleton';
import { Badge } from '../dashboard/parts';
import { PRIORITY_LABEL, type RecResult } from '../../lib/ai';
import { useFetch } from '../../lib/useFetch';

const tone = { high: 'green', medium: 'blue', low: 'amber' } as const;

// The top skill suggestions for this student, from the same engine as the full recommendations page.
export default function DashboardRecommendations() {
  const { data, loading, error } = useFetch<RecResult>('/ai/recommendations');
  if (loading && !data) return <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}</div>;
  if (error) return <p role="alert" className="text-sm text-red-300">{error}</p>;
  if (!data) return null;
  const top = data.recommendations.slice(0, 3);
  return (
    <div>
      {top.length === 0 ? <p className="text-sm text-[var(--muted)]">You already list every skill we can suggest from today's listings. Keep building projects and strengthening what you have.</p> : (
        <ul className="grid gap-4 md:grid-cols-3">{top.map((r) => (
          <li key={r.skill} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><div className="flex items-start justify-between gap-2"><b>{r.skill}</b><Badge tone={tone[r.priority]}>{PRIORITY_LABEL[r.priority]}</Badge></div><p className="mt-2 text-sm text-[var(--muted)]">{r.reasons[0]}</p></li>))}</ul>)}
      {data.notes[0] && <p className="mt-3 text-xs text-[var(--muted)]">{data.notes[0]}</p>}
      <Link to="/student/recommendations" className="mt-4 inline-block text-sm font-medium text-brand-bright">See all recommendations and what they would change →</Link>
    </div>
  );
}
