import { useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { Field, TextArea } from '../../components/Field';
import Button from '../../components/Button';
import { ErrorBox } from '../../components/opportunity/parts';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { errorText, fieldErrors } from '../../lib/forms';
import { useFetch } from '../../lib/useFetch';

type Kind = 'SINGLE' | 'MULTIPLE' | 'SHORT'; type AStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
interface Summary { id: string; slug: string; title: string; skill: string; status: AStatus; estimatedMinutes: number; passMarkPercent: number; questionCount: number; attemptCount: number; relatedCourseSlug: string | null }
interface Q { uid: string; id?: string; kind: Kind; prompt: string; code: string; topic: string; options: string[]; correct: number[]; accepted: string; explanation: string; points: number }
interface Form { id?: string; slug: string; title: string; skill: string; description: string; estimatedMinutes: number; passMarkPercent: number; relatedCourseSlug: string; status: AStatus; questions: Q[]; attemptCount: number }
interface ServerQ { id: string; kind: Kind; prompt: string; code: string | null; topic: string | null; options: string[]; correctIndex: number; correctIndexes: number[]; acceptedAnswers: string[]; explanation: string | null; points: number }
interface Full { id: string; slug: string; title: string; skill: string; description: string; estimatedMinutes: number; passMarkPercent: number; relatedCourseSlug: string | null; status: AStatus; questions: ServerQ[]; attemptCount: number }

let seq = 0; const uid = () => `k${++seq}`; // stable per-question key for React: it must not change while the admin types
const blankQ = (): Q => ({ uid: uid(), kind: 'SINGLE', prompt: '', code: '', topic: '', options: ['', '', ''], correct: [0], accepted: '', explanation: '', points: 1 });
const blankForm = (): Form => ({ slug: '', title: '', skill: '', description: '', estimatedMinutes: 10, passMarkPercent: 60, relatedCourseSlug: '', status: 'DRAFT', questions: Array.from({ length: 5 }, blankQ), attemptCount: 0 });
const fromServer = (a: Full): Form => ({ id: a.id, slug: a.slug, title: a.title, skill: a.skill, description: a.description, estimatedMinutes: a.estimatedMinutes, passMarkPercent: a.passMarkPercent, relatedCourseSlug: a.relatedCourseSlug ?? '', status: a.status, attemptCount: a.attemptCount,
  questions: a.questions.map((q) => ({ uid: uid(), id: q.id, kind: q.kind, prompt: q.prompt, code: q.code ?? '', topic: q.topic ?? '', options: q.kind === 'SHORT' ? ['', '', ''] : q.options, correct: q.kind === 'MULTIPLE' ? q.correctIndexes : q.kind === 'SINGLE' ? [q.correctIndex] : [], accepted: q.acceptedAnswers.join('\n'), explanation: q.explanation ?? '', points: q.points })) });
// Only the fields that belong to the question type are sent, so a question switched from one type to another carries no stale data.
const toPayload = (f: Form) => ({
  title: f.title, skill: f.skill, description: f.description, estimatedMinutes: Number(f.estimatedMinutes), passMarkPercent: Number(f.passMarkPercent), relatedCourseSlug: f.relatedCourseSlug.trim() || null,
  questions: f.questions.map((q) => ({
    ...(q.id ? { id: q.id } : {}), kind: q.kind, prompt: q.prompt, code: q.code.trim() ? q.code : null, topic: q.topic.trim() || null, explanation: q.explanation.trim() || null, points: Number(q.points),
    ...(q.kind === 'SHORT' ? { acceptedAnswers: q.accepted.split('\n').map((s) => s.trim()).filter(Boolean) } : { options: q.options, ...(q.kind === 'SINGLE' ? { correctIndex: q.correct[0] ?? 0 } : { correctIndexes: q.correct }) }),
  })),
});
const statusTone = { DRAFT: 'amber', PUBLISHED: 'green', ARCHIVED: 'blue' } as const;

function QuestionEditor({ q, i, total, errs, set, move, remove, copy }: { q: Q; i: number; total: number; errs: Record<string, string>; set: (p: Partial<Q>) => void; move: (d: -1 | 1) => void; remove: () => void; copy: () => void }) {
  const e = (k: string) => errs[`questions.${i}.${k}`]; const id = (k: string) => `q${i}-${k}`;
  const setOption = (n: number, v: string) => set({ options: q.options.map((o, j) => (j === n ? v : o)) });
  const removeOption = (n: number) => set({ options: q.options.filter((_, j) => j !== n), correct: q.correct.filter((c) => c !== n).map((c) => (c > n ? c - 1 : c)) }); // indexes after the removed option shift down
  const toggle = (n: number) => set({ correct: q.kind === 'SINGLE' ? [n] : q.correct.includes(n) ? q.correct.filter((c) => c !== n) : [...q.correct, n] });
  const changeKind = (kind: Kind) => set({ kind, correct: kind === 'SINGLE' ? [0] : [], options: q.options.length < 3 ? [...q.options, ...Array(3 - q.options.length).fill('')] : q.options });
  return (
    <li className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">Question {i + 1}{q.id ? '' : <span className="ml-2 text-xs font-normal text-[var(--muted)]">new</span>}</h4>
        <div className="flex items-center gap-1" role="group" aria-label={`Actions for question ${i + 1}`}>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30" disabled={i === 0} onClick={() => move(-1)} aria-label={`Move question ${i + 1} up`}><ArrowUp size={15} /></button>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30" disabled={i === total - 1} onClick={() => move(1)} aria-label={`Move question ${i + 1} down`}><ArrowDown size={15} /></button>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10" onClick={copy} aria-label={`Duplicate question ${i + 1}`}><Copy size={15} /></button>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-full hover:bg-red-500/20 hover:text-red-300" onClick={remove} aria-label={`Delete question ${i + 1}`}><Trash2 size={15} /></button></div></div>
      <div className="grid gap-4 md:grid-cols-3">
        <div><label htmlFor={id('kind')} className="mb-1.5 block text-sm">Type</label><select id={id('kind')} className="input" value={q.kind} onChange={(ev) => changeKind(ev.target.value as Kind)}><option value="SINGLE">Single choice</option><option value="MULTIPLE">Multiple select</option><option value="SHORT">Short answer</option></select></div>
        <Field id={id('topic')} label="Topic (optional)" value={q.topic} onChange={(ev) => set({ topic: ev.target.value })} error={e('topic')} />
        <div><label htmlFor={id('points')} className="mb-1.5 block text-sm">Points</label><select id={id('points')} className="input" value={q.points} onChange={(ev) => set({ points: Number(ev.target.value) })}>{[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
        <div className="md:col-span-3"><TextArea id={id('prompt')} label="Question" rows={2} value={q.prompt} onChange={(ev) => set({ prompt: ev.target.value })} error={e('prompt')} /></div>
        <div className="md:col-span-3"><label htmlFor={id('code')} className="mb-1.5 block text-sm">Code snippet (optional)</label><textarea id={id('code')} rows={3} className="input font-mono text-xs" value={q.code} onChange={(ev) => set({ code: ev.target.value })} spellCheck={false} />{e('code') && <p role="alert" className="mt-1.5 text-sm text-red-400">{e('code')}</p>}</div>
        {q.kind !== 'SHORT' ? (
          <fieldset className="md:col-span-3"><legend className="mb-1.5 text-sm">Answer options <span className="text-[var(--muted)]">({q.kind === 'SINGLE' ? 'select the one correct answer' : 'tick every correct answer, but not all of them'})</span></legend>
            <ul className="space-y-2">{q.options.map((o, n) => (
              <li key={n} className="flex items-center gap-3"><input type={q.kind === 'SINGLE' ? 'radio' : 'checkbox'} name={id('correct')} className="h-4 w-4 shrink-0 accent-[#3478f6]" checked={q.correct.includes(n)} onChange={() => toggle(n)} aria-label={`Option ${n + 1} is correct`} />
                <input className="input !py-2" aria-label={`Option ${n + 1} text`} value={o} onChange={(ev) => setOption(n, ev.target.value)} maxLength={300} />
                <button type="button" onClick={() => removeOption(n)} disabled={q.options.length <= 2} aria-label={`Remove option ${n + 1}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:text-red-300 disabled:opacity-30"><Trash2 size={14} /></button></li>))}</ul>
            {q.options.length < 6 && <button type="button" onClick={() => set({ options: [...q.options, ''] })} className="mt-2 inline-flex items-center gap-1.5 text-sm text-brand-bright"><Plus size={14} />Add option</button>}
            {(e('options') || e('correctIndex') || e('correctIndexes')) && <p role="alert" className="mt-1.5 text-sm text-red-400">{e('options') ?? e('correctIndex') ?? e('correctIndexes')}</p>}</fieldset>
        ) : <div className="md:col-span-3"><TextArea id={id('accepted')} label="Accepted answers (one per line; case and spacing are ignored)" rows={3} value={q.accepted} onChange={(ev) => set({ accepted: ev.target.value })} error={e('acceptedAnswers')} /></div>}
        <div className="md:col-span-3"><TextArea id={id('explanation')} label="Explanation shown after the answer (optional)" rows={2} value={q.explanation} onChange={(ev) => set({ explanation: ev.target.value })} error={e('explanation')} /></div>
      </div>
    </li>
  );
}

function Editor({ initial, onClose, onSaved }: { initial: Form; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(initial); const isNew = !f.id; const courses = useFetch<{ courses: { slug: string; title: string }[] }>('/admin/courses');
  const [errs, setErrs] = useState<Record<string, string>>({}); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const setQ = (i: number, p: Partial<Q>) => setF((x) => ({ ...x, questions: x.questions.map((q, j) => (j === i ? { ...q, ...p } : q)) }));
  const move = (i: number, d: -1 | 1) => setF((x) => { const qs = [...x.questions]; const j = i + d; if (j < 0 || j >= qs.length) return x; [qs[i], qs[j]] = [qs[j]!, qs[i]!]; return { ...x, questions: qs }; });
  const save = async () => {
    setBusy(true); setMsg(null); setErrs({});
    try {
      const body = toPayload(f);
      const r = isNew ? await api<{ assessment: Full }>('/admin/assessments', { method: 'POST', body: { ...body, slug: f.slug, status: 'DRAFT' } }) : await api<{ assessment: Full }>(`/admin/assessments/${f.id}`, { method: 'PUT', body: { ...body, slug: f.slug } });
      setF(fromServer(r.assessment)); setMsg({ ok: true, text: isNew ? 'Created as a draft. Publish it when you are ready.' : 'Saved.' }); onSaved();
    } catch (e) { const fe = fieldErrors(e); setErrs(fe); setMsg({ ok: false, text: Object.keys(fe).length ? `Please fix ${Object.keys(fe).length} highlighted ${Object.keys(fe).length === 1 ? 'field' : 'fields'}.` : errorText(e) }); } finally { setBusy(false); }
  };
  const status = async (s: AStatus) => {
    if (!f.id) return; setBusy(true); setMsg(null); setErrs({});
    try { const r = await api<{ assessment: Full }>(`/admin/assessments/${f.id}/status`, { method: 'PATCH', body: { status: s } }); setF(fromServer(r.assessment)); setMsg({ ok: true, text: s === 'PUBLISHED' ? 'Published. Students can take it now.' : s === 'ARCHIVED' ? 'Archived. Students no longer see it; attempt history is kept.' : 'Moved back to draft.' }); onSaved(); }
    catch (e) { setErrs(fieldErrors(e)); setMsg({ ok: false, text: errorText(e) }); } finally { setBusy(false); }
  };
  const top = (k: string) => errs[k];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-xl font-semibold">{isNew ? 'New assessment' : `Edit: ${f.title}`}</h3><div className="flex items-center gap-3">{!isNew && <Badge tone={statusTone[f.status]}>{f.status.toLowerCase()}</Badge>}<button onClick={onClose} className="text-sm text-[var(--muted)] hover:text-white">Back to list</button></div></div>
      {f.attemptCount > 0 && <p role="note" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">{f.attemptCount} {f.attemptCount === 1 ? 'student has' : 'students have'} attempted this assessment. Their past results are kept exactly as they were. Questions you keep (even reworded) stay linked; questions you delete are removed from the assessment.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <Field id="a-title" label="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} error={top('title')} />
        <Field id="a-skill" label="Skill it confirms" hint="Shown on the student's profile after they pass, for example JavaScript." value={f.skill} onChange={(e) => setF({ ...f, skill: e.target.value })} error={top('skill')} />
        <Field id="a-slug" label="Address (permanent)" hint={isNew ? 'Lowercase letters, numbers and hyphens. It cannot be changed later.' : 'Cannot be changed.'} value={f.slug} disabled={!isNew} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} error={top('slug')} />
        <div><label htmlFor="a-course" className="mb-1.5 block text-sm">Related course (optional)</label><input id="a-course" list="a-courses" className="input" value={f.relatedCourseSlug} onChange={(e) => setF({ ...f, relatedCourseSlug: e.target.value })} aria-invalid={!!top('relatedCourseSlug')} /><datalist id="a-courses">{courses.data?.courses.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}</datalist>{top('relatedCourseSlug') && <p role="alert" className="mt-1.5 text-sm text-red-400">{top('relatedCourseSlug')}</p>}</div>
        <div className="md:col-span-2"><TextArea id="a-desc" label="Description" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} error={top('description')} /></div>
        <Field id="a-min" label="Estimated minutes" type="number" min={1} value={f.estimatedMinutes} onChange={(e) => setF({ ...f, estimatedMinutes: Number(e.target.value) })} error={top('estimatedMinutes')} />
        <Field id="a-pass" label="Pass mark (%)" type="number" min={1} max={100} value={f.passMarkPercent} onChange={(e) => setF({ ...f, passMarkPercent: Number(e.target.value) })} error={top('passMarkPercent')} />
      </div>
      <section aria-label="Questions"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h4 className="font-display text-lg font-semibold">Questions ({f.questions.length})</h4><span className="text-xs text-[var(--muted)]">At least 5 are needed to publish.</span></div>
        {errs.questions && <div className="mb-3"><ErrorBox>{errs.questions}</ErrorBox></div>}
        <ol className="space-y-4">{f.questions.map((q, i) => <QuestionEditor key={q.uid} q={q} i={i} total={f.questions.length} errs={errs} set={(p) => setQ(i, p)} move={(d) => move(i, d)}
          remove={() => { if (f.questions.length <= 1 || window.confirm(`Delete question ${i + 1}?`)) setF({ ...f, questions: f.questions.filter((_, j) => j !== i) }); }} copy={() => setF({ ...f, questions: [...f.questions.slice(0, i + 1), { ...q, id: undefined, uid: uid() }, ...f.questions.slice(i + 1)] })} />)}</ol>
        <button type="button" onClick={() => setF({ ...f, questions: [...f.questions, blankQ()] })} className="btn btn-ghost mt-4"><Plus size={16} />Add question</button></section>
      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-navy-950/90 p-4 backdrop-blur">
        <Button onClick={save}>{busy ? 'Saving…' : isNew ? 'Create draft' : 'Save changes'}</Button>
        {!isNew && f.status !== 'PUBLISHED' && <button disabled={busy} onClick={() => status('PUBLISHED')} className="btn btn-ghost">Publish</button>}{!isNew && f.status === 'PUBLISHED' && <button disabled={busy} onClick={() => status('ARCHIVED')} className="btn btn-ghost">Archive</button>}{!isNew && f.status === 'PUBLISHED' && <button disabled={busy} onClick={() => status('DRAFT')} className="text-sm text-[var(--muted)] hover:text-white">Unpublish to draft</button>}
        {msg && <span role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</span>}</div>
    </div>
  );
}

export default function AdminAssessments() {
  const { data, loading, error, reload } = useFetch<{ assessments: Summary[] }>('/admin/assessments');
  const [editing, setEditing] = useState<Form | null>(null); const [note, setNote] = useState(''); const [busyId, setBusyId] = useState<string | null>(null);
  const open = async (id: string) => { setNote(''); setBusyId(id); try { setEditing(fromServer((await api<{ assessment: Full }>(`/admin/assessments/${id}`)).assessment)); } catch (e) { setNote(errorText(e)); } finally { setBusyId(null); } };
  const remove = async (a: Summary) => { if (!window.confirm(`Delete "${a.title}"? This cannot be undone.`)) return; setNote(''); try { await api(`/admin/assessments/${a.id}`, { method: 'DELETE' }); reload(); } catch (e) { setNote(errorText(e)); } };
  if (editing) return <Editor initial={editing} onClose={() => { setEditing(null); reload(); }} onSaved={reload} />;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-2xl text-sm text-[var(--muted)]">Standalone skill assessments. Course quizzes and final exams are edited in the course editor. Changes never rewrite what students already scored.</p><button onClick={() => setEditing(blankForm())} className="btn btn-primary"><Plus size={16} />New assessment</button></div>
      {note && <div className="mt-4"><ErrorBox>{note}</ErrorBox></div>}{error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}{loading && !data && <Skeleton className="mt-4 h-32" />}
      {data?.assessments.length === 0 && <div className="mt-4"><EmptyState text="No skill assessments yet. Create the first one." /></div>}
      <ul className="mt-4 space-y-3">{data?.assessments.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/5 p-4">
          <div className="min-w-0"><p className="flex flex-wrap items-center gap-2 font-semibold">{a.title}<Badge tone={statusTone[a.status]}>{a.status.toLowerCase()}</Badge></p><p className="text-sm text-[var(--muted)]">{a.skill} · {a.questionCount} questions · pass {a.passMarkPercent}% · {a.attemptCount} {a.attemptCount === 1 ? 'attempt' : 'attempts'} · <code className="text-xs">{a.slug}</code></p></div>
          <div className="flex items-center gap-4 text-sm"><button onClick={() => void open(a.id)} disabled={busyId === a.id} className="text-brand-bright">{busyId === a.id ? 'Opening…' : 'Edit'}</button>{a.attemptCount === 0 ? <button onClick={() => void remove(a)} className="text-red-300 hover:underline">Delete</button> : <span className="text-xs text-[var(--muted)]">Has attempts: archive instead</span>}</div>
        </li>))}</ul>
    </div>
  );
}
