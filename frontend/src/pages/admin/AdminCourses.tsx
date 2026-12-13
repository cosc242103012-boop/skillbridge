import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { EmptyState } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';

interface Row { id: string; slug: string; title: string; category: string; difficulty: string; status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'; modules: number; lessons: number; enrollments: number; certificates: number }

// Course list for admins: publish or archive, open the editor, create or delete (deleting is blocked once students have enrolled).
export default function AdminCourses() {
  const { data, error, loading, reload } = useFetch<{ courses: Row[] }>('/admin/courses');
  const [msg, setMsg] = useState('');
  const run = async (fn: () => Promise<unknown>) => { setMsg(''); try { await fn(); await reload(); } catch (e) { setMsg(e instanceof Error ? e.message : 'Action failed.'); } };

  if (loading && !data) return <div className="space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>;
  if (error || !data) return <p role="alert" className="text-red-300">{error}</p>;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[var(--muted)]">{data.courses.length} courses. Only published courses appear in the public catalogue.</p><Link to="/admin/courses/new" className="btn btn-primary !py-2"><Plus size={16} />New course</Link></div>
      {msg && <p role="alert" className="mb-3 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{msg}</p>}
      {data.courses.length === 0 ? <EmptyState text="No courses yet. Create one, or run the database seed to load the starter courses." /> : (
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-[var(--muted)]"><tr><th className="py-2 pr-3 font-medium">Course</th><th className="pr-3 font-medium">Status</th><th className="pr-3 font-medium">Lessons</th><th className="pr-3 font-medium">Enrolled</th><th className="text-right font-medium">Actions</th></tr></thead>
          <tbody>{data.courses.map((c) => (
            <tr key={c.id} className="border-t border-white/10">
              <td className="py-3 pr-3"><b>{c.title}</b><div className="text-xs text-[var(--muted)]">{c.category} · {c.difficulty.toLowerCase()} · {c.modules} stages</div></td>
              <td className="pr-3"><select aria-label={`Status of ${c.title}`} className="input !w-36 !py-1.5 text-sm" value={c.status} onChange={(e) => run(() => api(`/admin/courses/${c.id}/status`, { method: 'PATCH', body: { status: e.target.value } }))}><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></select></td>
              <td className="pr-3">{c.lessons}</td><td className="pr-3">{c.enrollments}</td>
              <td className="text-right"><span className="inline-flex gap-2">
                <Link to={`/admin/courses/${c.id}`} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 hover:border-brand-bright"><Pencil size={14} />Edit</Link>
                <button className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 hover:border-red-400 disabled:opacity-40" disabled={c.enrollments > 0 || c.certificates > 0} title={c.enrollments ? 'Archive instead: students are enrolled' : 'Delete course'}
                  onClick={() => window.confirm(`Delete "${c.title}" permanently?`) && run(() => api(`/admin/courses/${c.id}`, { method: 'DELETE' }))}><Trash2 size={14} />Delete</button></span></td>
            </tr>))}</tbody></table></div>)}
    </div>
  );
}
