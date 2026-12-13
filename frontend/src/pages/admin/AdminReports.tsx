import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { EmptyState } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';
import { useFetch } from '../../lib/useFetch';

interface Report { id: string; title: string; description: string; generatedAt: string; columns: { key: string; label: string }[]; rows: Record<string, string | number>[] }
const tabs = [['users', 'Sign-ups'], ['courses', 'Courses'], ['assessments', 'Assessments'], ['opportunities', 'Jobs & internships'], ['applications', 'Applications']] as const;

export default function AdminReports() {
  const [id, setId] = useState<string>('users');
  const { data, loading, error } = useFetch<Report>(`/admin/reports/${id}`);
  return (
    <div>
      <div role="tablist" aria-label="Reports" className="mb-4 flex flex-wrap gap-2">
        {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={id === k} onClick={() => setId(k)} className={`rounded-full border px-4 py-1.5 text-sm ${id === k ? 'border-brand-bright bg-brand/20 text-white' : 'border-white/15 text-[var(--muted)] hover:text-white'}`}>{label}</button>)}
      </div>
      {loading && <Skeleton className="h-48" />}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {data && !loading && (
        <div role="tabpanel">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="font-display text-base font-semibold">{data.title}</h3><p className="text-sm text-[var(--muted)]">{data.description}</p><p className="mt-1 text-xs text-[var(--muted)]">Calculated from live database records at {new Date(data.generatedAt).toLocaleString()}.</p></div>
            <a href={`/api/admin/reports/${data.id}/csv`} className="btn btn-ghost" download><Download size={15} />Download CSV</a>
          </div>
          {data.id === 'users' && data.rows.length > 0 && (
            <div className="mb-4 h-64" role="img" aria-label="Stacked bar chart of new accounts per week by role">
              <ResponsiveContainer width="100%" height="100%"><BarChart data={data.rows}><CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.08)" /><XAxis dataKey="week" stroke="#8b95ad" fontSize={11} /><YAxis allowDecimals={false} stroke="#8b95ad" fontSize={11} /><Tooltip contentStyle={{ background: '#09183E', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12 }} /><Legend />
                <Bar dataKey="students" name="Students" stackId="a" fill="#3478F6" /><Bar dataKey="employers" name="Employers" stackId="a" fill="#7C5CFF" /><Bar dataKey="admins" name="Admins" stackId="a" fill="#F59E0B" /></BarChart></ResponsiveContainer>
            </div>)}
          {data.rows.length === 0 ? <EmptyState text="No data yet for this report. It fills in as people use the platform." /> : (
            <div className="overflow-x-auto rounded-2xl border border-white/10"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-white/5 text-[var(--muted)]"><tr>{data.columns.map((c) => <th key={c.key} scope="col" className="px-4 py-2.5 font-medium">{c.label}</th>)}</tr></thead>
              <tbody>{data.rows.map((r, i) => <tr key={i} className="border-t border-white/10">{data.columns.map((c) => <td key={c.key} className="px-4 py-2.5">{r[c.key]}</td>)}</tr>)}</tbody></table></div>)}
        </div>)}
    </div>
  );
}
