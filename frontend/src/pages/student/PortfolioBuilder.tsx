import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Download, ExternalLink, Eye, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import SubPage from '../../components/dashboard/SubPage';
import { Badge, EmptyState, ProgressBar } from '../../components/dashboard/parts';
import { Field, TextArea } from '../../components/Field';
import Button from '../../components/Button';
import { Skeleton } from '../../components/Skeleton';
import { ErrorBox } from '../../components/opportunity/parts';
import { api } from '../../lib/api';
import { errorText, fieldErrors } from '../../lib/forms';
import { parseTags } from '../../lib/opportunities';
import { useFetch } from '../../lib/useFetch';

interface Project { id: string; title: string; description: string; techStack: string[]; imageUrl: string | null; liveUrl: string | null; repoUrl: string | null; role: string | null; featured: boolean; hiddenByAdmin: boolean; importedFromCourse: boolean }
interface SkillRow { name: string; level: number; source: string; scorePercent: number | null }
interface Data {
  portfolio: { slug: string; title: string; about: string | null; isPublic: boolean; showSkills: boolean; showCertificates: boolean };
  projects: Project[]; skills: SkillRow[]; certificateCount: number; limits: { maxProjects: number; maxFeatured: number; maxSkills: number };
  checklist: { percent: number; missing: string[] };
}
const LEVELS = ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'];
const blank = { title: '', description: '', tech: '', imageUrl: '', liveUrl: '', repoUrl: '', role: '', featured: false };

function Settings({ d, onSaved }: { d: Data['portfolio']; onSaved: () => void }) {
  const [v, setV] = useState({ title: d.title, about: d.about ?? '', slug: d.slug, isPublic: d.isPublic, showSkills: d.showSkills, showCertificates: d.showCertificates });
  const [errs, setErrs] = useState<Record<string, string>>({}); const [msg, setMsg] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErrs({}); setMsg('');
    try { await api('/portfolio/me', { method: 'PATCH', body: v }); setMsg('Saved.'); onSaved(); } catch (er) { setErrs(fieldErrors(er)); setMsg(errorText(er, 'Could not save.')); }
  };
  const check = (k: 'isPublic' | 'showSkills' | 'showCertificates', label: string, hint?: string) => <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-[#3478f6]" checked={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.checked })} /><span>{label}{hint && <span className="block text-xs text-[var(--muted)]">{hint}</span>}</span></label>;
  return (
    <form onSubmit={save} noValidate className="grid gap-4 md:grid-cols-2">
      <Field id="title" label="Portfolio title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} error={errs.title} />
      <Field id="slug" label="Your address" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value.toLowerCase() })} error={errs.slug} hint={`${window.location.origin}/portfolio/${v.slug || 'your-name'}`} />
      <div className="md:col-span-2"><TextArea id="about" label="About you" rows={5} maxLength={1500} value={v.about} onChange={(e) => setV({ ...v, about: e.target.value })} error={errs.about} /></div>
      <div className="space-y-3 md:col-span-2">
        {check('isPublic', 'Publish my portfolio', 'Anyone with the link can see it, and your projects appear in the project showcase. Your email is never shown. Leave it off to keep it private.')}
        {check('showSkills', 'Show my skills')}{check('showCertificates', 'Show my verified certificates')}
      </div>
      <div className="flex items-center gap-4 md:col-span-2"><Button type="submit">Save portfolio settings</Button>{msg && <span role="status" className="text-sm text-[var(--muted)]">{msg}</span>}</div>
    </form>
  );
}

function SkillsEditor({ initial, max, onSaved }: { initial: SkillRow[]; max: number; onSaved: () => void }) {
  const [rows, setRows] = useState(initial); const [name, setName] = useState(''); const [level, setLevel] = useState(3); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const add = () => {
    const n = name.trim().replace(/\s+/g, ' '); if (!n) return;
    if (rows.some((r) => r.name.toLowerCase() === n.toLowerCase())) { setErr('You already listed that skill.'); return; }
    if (rows.length >= max) { setErr(`You can list at most ${max} skills.`); return; }
    setRows([...rows, { name: n, level, source: 'self', scorePercent: null }]); setName(''); setErr('');
  };
  const save = async () => { setMsg(''); setErr(''); try { await api('/portfolio/me/skills', { method: 'PUT', body: { skills: rows.map(({ name: n, level: l }) => ({ name: n, level: l })) } }); setMsg('Skills saved.'); onSaved(); } catch (e) { setErr(errorText(e, 'Could not save skills.')); } };
  return (
    <div>
      {rows.length === 0 ? <EmptyState text="No skills yet. Add the skills you want employers to see." /> : (
        <ul className="grid gap-2 md:grid-cols-2">{rows.map((r) => (
          <li key={r.name} className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-2.5 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
            {r.source === 'assessment' ? <Badge tone="green">{LEVELS[r.level]} · assessed</Badge> : <>
              <select aria-label={`Level for ${r.name}`} className="input !w-auto !py-1 text-sm" value={r.level} onChange={(e) => setRows(rows.map((x) => (x.name === r.name ? { ...x, level: Number(e.target.value) } : x)))}>{[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>{LEVELS[l]}</option>)}</select>
              <button aria-label={`Remove ${r.name}`} onClick={() => setRows(rows.filter((x) => x.name !== r.name))} className="text-[var(--muted)] hover:text-red-300"><X size={16} /></button></>}
          </li>))}</ul>)}
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1"><label htmlFor="newSkill" className="mb-1.5 block text-sm">Add a skill</label><input id="newSkill" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} placeholder="e.g. React" /></div>
        <select aria-label="Skill level" className="input !w-auto" value={level} onChange={(e) => setLevel(Number(e.target.value))}>{[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>{LEVELS[l]}</option>)}</select>
        <button type="button" onClick={add} className="btn btn-ghost"><Plus size={16} />Add</button>
        <Button onClick={save}>Save skills</Button>
      </div>
      <p className="mt-2 text-xs text-[var(--muted)]">Skills confirmed by a SkillBridge assessment keep their measured level and cannot be edited here. Retake the assessment to improve them.</p>
      {(msg || err) && <p role={err ? 'alert' : 'status'} className={`mt-2 text-sm ${err ? 'text-red-300' : 'text-emerald-300'}`}>{err || msg}</p>}
    </div>
  );
}

function ProjectForm({ initial, id, onDone, onCancel }: { initial: typeof blank; id?: string; onDone: () => void; onCancel: () => void }) {
  const [v, setV] = useState(initial); const [errs, setErrs] = useState<Record<string, string>>({}); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErrs({}); setMsg(''); setBusy(true);
    const body = { title: v.title, description: v.description, techStack: parseTags(v.tech, 12), imageUrl: v.imageUrl, liveUrl: v.liveUrl, repoUrl: v.repoUrl, role: v.role, featured: v.featured };
    try { await api(id ? `/portfolio/me/projects/${id}` : '/portfolio/me/projects', { method: id ? 'PATCH' : 'POST', body }); onDone(); }
    catch (er) { setErrs(fieldErrors(er)); setMsg(errorText(er, 'Could not save the project.')); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-4 rounded-2xl border border-brand-bright/30 bg-white/[0.03] p-5 md:grid-cols-2" aria-label={id ? 'Edit project' : 'Add project'}>
      <Field id="p-title" label="Project title" value={v.title} onChange={set('title')} error={errs.title} />
      <Field id="p-role" label="Your role (optional)" placeholder="e.g. Solo developer" value={v.role} onChange={set('role')} error={errs.role} />
      <div className="md:col-span-2"><TextArea id="p-desc" label="What is it and what did you do?" rows={4} maxLength={2000} value={v.description} onChange={set('description')} error={errs.description} /></div>
      <div className="md:col-span-2"><Field id="p-tech" label="Technologies (comma separated)" placeholder="React, Node.js, PostgreSQL" value={v.tech} onChange={set('tech')} error={errs.techStack} /></div>
      <Field id="p-live" label="Live demo link" placeholder="https://" value={v.liveUrl} onChange={set('liveUrl')} error={errs.liveUrl} />
      <Field id="p-repo" label="Source code link" placeholder="https://github.com/…" value={v.repoUrl} onChange={set('repoUrl')} error={errs.repoUrl} />
      <div className="md:col-span-2"><Field id="p-img" label="Screenshot link (optional)" placeholder="https://…/screenshot.png" hint="Paste the address of an image hosted elsewhere. Uploads are not supported yet." value={v.imageUrl} onChange={set('imageUrl')} error={errs.imageUrl} /></div>
      <label className="flex items-center gap-3 text-sm md:col-span-2"><input type="checkbox" className="h-4 w-4 accent-[#3478f6]" checked={v.featured} onChange={(e) => setV({ ...v, featured: e.target.checked })} />Feature this project (up to 3)</label>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2"><Button type="submit">{busy ? 'Saving…' : id ? 'Save changes' : 'Add project'}</Button><button type="button" onClick={onCancel} className="btn btn-ghost">Cancel</button>{msg && <span role="alert" className="text-sm text-red-300">{msg}</span>}</div>
    </form>
  );
}

export default function PortfolioBuilder() {
  const { data, loading, error, reload } = useFetch<Data>('/portfolio/me');
  const imp = useFetch<{ items: { id: string; projectTitle: string; courseTitle: string; hasLink: boolean }[] }>('/portfolio/me/importable');
  const [editing, setEditing] = useState<string | 'new' | null>(null); const [note, setNote] = useState('');
  const refresh = () => { reload(); imp.reload(); };
  const act = async (fn: () => Promise<unknown>) => { setNote(''); try { await fn(); refresh(); } catch (e) { setNote(errorText(e)); } };
  const move = (i: number, dir: -1 | 1) => { if (!data) return; const ids = data.projects.map((p) => p.id); const j = i + dir; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j]!, ids[i]!]; void act(() => api('/portfolio/me/projects/reorder', { method: 'POST', body: { ids } })); };
  const url = data ? `${window.location.origin}/portfolio/${data.portfolio.slug}` : '';

  return (
    <SubPage title="Portfolio builder" subtitle="Show employers what you can do. Add projects, list your skills and publish when you are ready." back="/student" backLabel="Back to dashboard"
      actions={data && <Link to={`/portfolio/${data.portfolio.slug}`} className="btn btn-ghost"><Eye size={16} />Preview{data.portfolio.isPublic ? ' public page' : ' (only you can see it)'}</Link>}>
      {loading && !data && <div className="space-y-4"><Skeleton className="h-32" /><Skeleton className="h-72" /></div>}
      {error && <ErrorBox>{error}</ErrorBox>}
      {note && <ErrorBox>{note}</ErrorBox>}
      {data && <>
        <section className="card p-6" aria-label="Completeness">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">Portfolio strength</h2>{data.portfolio.isPublic ? <Badge tone="green">Published</Badge> : <Badge tone="amber">Private</Badge>}</div>
          <div className="mt-4"><ProgressBar percent={data.checklist.percent} /></div>
          {data.checklist.missing.length > 0 ? <ul className="mt-3 list-disc pl-5 text-sm text-[var(--muted)]">{data.checklist.missing.map((m) => <li key={m}>{m}</li>)}</ul> : <p className="mt-3 text-sm text-emerald-300">Everything is in place. Share your link: <a className="underline" href={url}>{url}</a></p>}
        </section>

        <section className="card p-6"><h2 className="mb-4 font-display text-lg font-semibold">Settings</h2><Settings key={data.portfolio.slug + data.portfolio.isPublic} d={data.portfolio} onSaved={refresh} /></section>

        <section className="card p-6"><h2 className="mb-4 font-display text-lg font-semibold">Skills</h2><SkillsEditor key={data.skills.map((s) => `${s.name}${s.level}`).join()} initial={data.skills} max={data.limits.maxSkills} onSaved={refresh} /></section>

        <section className="card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">Projects <span className="text-sm font-normal text-[var(--muted)]">{data.projects.length} / {data.limits.maxProjects}</span></h2>
            {editing === null && data.projects.length < data.limits.maxProjects && <button onClick={() => setEditing('new')} className="btn btn-primary"><Plus size={16} />Add project</button>}</div>
          {editing === 'new' && <div className="mb-6"><ProjectForm initial={blank} onDone={() => { setEditing(null); refresh(); }} onCancel={() => setEditing(null)} /></div>}
          {data.projects.length === 0 && editing !== 'new' && <EmptyState text="No projects yet. Add one, or import a project you finished in a course below." />}
          <ul className="space-y-3">{data.projects.map((p, i) => (
            <li key={p.id}>
              {editing === p.id ? <ProjectForm id={p.id} initial={{ title: p.title, description: p.description, tech: p.techStack.join(', '), imageUrl: p.imageUrl ?? '', liveUrl: p.liveUrl ?? '', repoUrl: p.repoUrl ?? '', role: p.role ?? '', featured: p.featured }} onDone={() => { setEditing(null); refresh(); }} onCancel={() => setEditing(null)} /> : (
                <div className="flex flex-wrap items-start gap-4 rounded-2xl bg-white/5 p-4">
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b>{p.title}</b>{p.featured && <Badge tone="amber"><span className="inline-flex items-center gap-1"><Star size={11} />Featured</span></Badge>}{p.importedFromCourse && <Badge>From a course</Badge>}{p.hiddenByAdmin && <Badge tone="red">Hidden by a moderator</Badge>}</div>
                    <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">{p.description}</p>
                    {p.techStack.length > 0 && <p className="mt-1 text-xs text-[var(--muted)]">{p.techStack.join(' · ')}</p>}</div>
                  <div className="flex shrink-0 items-center gap-1" role="group" aria-label={`Actions for ${p.title}`}>
                    <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${p.title} up`}><ArrowUp size={16} /></button>
                    <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30" disabled={i === data.projects.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${p.title} down`}><ArrowDown size={16} /></button>
                    <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10" onClick={() => setEditing(p.id)} aria-label={`Edit ${p.title}`}><Pencil size={16} /></button>
                    <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-red-500/20 hover:text-red-300" onClick={() => { if (window.confirm(`Delete "${p.title}" from your portfolio?`)) void act(() => api(`/portfolio/me/projects/${p.id}`, { method: 'DELETE' })); }} aria-label={`Delete ${p.title}`}><Trash2 size={16} /></button>
                  </div></div>)}
            </li>))}</ul>
          {imp.data && imp.data.items.length > 0 && (
            <div className="mt-6 border-t border-white/10 pt-5"><h3 className="flex items-center gap-2 text-sm font-semibold"><Download size={15} />Import a finished course project</h3>
              <ul className="mt-3 space-y-2">{imp.data.items.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-2.5 text-sm"><span><b>{s.projectTitle}</b> <span className="text-[var(--muted)]">· {s.courseTitle}</span></span><button className="text-brand-bright" onClick={() => void act(() => api(`/portfolio/me/import/${s.id}`, { method: 'POST' }))}>Add to portfolio</button></li>)}</ul></div>)}
        </section>
        <p className="flex items-center gap-2 text-xs text-[var(--muted)]"><ExternalLink size={13} />Employers you apply to can open a private portfolio only if you tick the share option on your application.</p>
      </>}
    </SubPage>
  );
}
