import { useState } from 'react';
import { CheckCircle2, FolderKanban } from 'lucide-react';
import { api } from '../../lib/api';
import type { Outline } from '../../lib/learnTypes';
import { useLearn } from './LearnLayout';

type P = Outline['projects'][number];

function Project({ p, onChange }: { p: P; onChange: () => Promise<void> }) {
  const [url, setUrl] = useState(''); const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const act = async (method: 'POST' | 'DELETE') => {
    setBusy(true); setErr('');
    try { await api(`/learn/projects/${p.id}/submit`, { method, body: method === 'POST' ? { url: url.trim() || null, notes: notes.trim() || null } : undefined }); await onChange(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not save.'); } finally { setBusy(false); }
  };
  return (
    <li className="card p-6">
      <div className="flex items-start justify-between gap-3"><div><span className="text-xs font-semibold uppercase tracking-wide text-brand-bright">{p.isFinal ? 'Final project (required to complete the course)' : 'Mini project'}</span><h2 className="mt-1 font-display text-xl font-semibold">{p.title}</h2></div>{p.submitted && <span className="flex items-center gap-1 text-sm text-emerald-400"><CheckCircle2 size={16} />Submitted</span>}</div>
      <p className="mt-3 text-[#d5dcec]">{p.brief}</p>
      {p.deliverables.length > 0 && <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-[var(--muted)] marker:text-brand-bright">{p.deliverables.map((d) => <li key={d}>{d}</li>)}</ul>}
      {p.submitted ? <button className="btn btn-ghost mt-5" disabled={busy} onClick={() => act('DELETE')}>Withdraw submission</button> : (
        <div className="mt-5 space-y-3">
          <div><label htmlFor={`u-${p.id}`} className="mb-1 block text-sm">Link to your work (optional)</label><input id={`u-${p.id}`} className="input" placeholder="https://github.com/you/project" value={url} onChange={(e) => setUrl(e.target.value)} /></div>
          <div><label htmlFor={`n-${p.id}`} className="mb-1 block text-sm">Notes (optional)</label><textarea id={`n-${p.id}`} rows={3} className="input" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <button className="btn btn-primary" disabled={busy} onClick={() => act('POST')}>{busy ? 'Saving...' : 'Mark as submitted'}</button>
        </div>)}
      {err && <p role="alert" className="mt-3 text-sm text-red-300">{err}</p>}
    </li>
  );
}

export default function ProjectsView() {
  const { outline, reload } = useLearn();
  return (
    <div>
      <h1 className="flex items-center gap-3 font-display text-3xl font-bold"><FolderKanban />Projects</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Build the projects to prove your skills. The final project is one of the requirements for completing the course.</p>
      <ul className="mt-8 space-y-6">{outline.projects.map((p) => <Project key={p.id} p={p} onChange={reload} />)}</ul>
      {outline.projects.length === 0 && <p className="mt-8 text-[var(--muted)]">This course has no projects yet.</p>}
    </div>
  );
}
