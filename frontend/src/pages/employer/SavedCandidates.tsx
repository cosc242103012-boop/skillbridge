import SubPage from '../../components/dashboard/SubPage';
import { EmptyState } from '../../components/dashboard/parts';
import { ErrorBox } from '../../components/opportunity/parts';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import type { Candidate } from '../../lib/candidates';
import { CandidateCard } from './Candidates';

export default function SavedCandidates() {
  const { data, loading, error, reload } = useFetch<{ items: Candidate[] }>('/employer/candidates/saved');
  const unsave = async (c: Candidate) => { try { await api(`/employer/candidates/${c.userId}/save`, { method: 'DELETE' }); reload(); } catch { /* the list reloads on the next visit */ } };
  return (
    <SubPage title="Saved candidates" subtitle="Students you bookmarked. A student who stops being discoverable disappears from this list." back="/employer/candidates" backLabel="Back to search">
      {loading && !data && <Skeleton className="h-40" />}{error && <ErrorBox>{error}</ErrorBox>}
      {data?.items.length === 0 && <EmptyState text="No saved candidates yet. Tap the bookmark on a candidate to keep them here." to="/employer/candidates" cta="Search candidates" />}
      <ul className="grid gap-4 md:grid-cols-2">{data?.items.map((c) => <div key={c.userId}><CandidateCard c={c} onToggleSave={unsave} />{c.note && <p className="mt-1 px-2 text-xs text-[var(--muted)]">Your note: {c.note}</p>}</div>)}</ul>
    </SubPage>
  );
}
