import { ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Plus, Save, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { cleanLines, joinLines, moveItem, removeAt, slugify, splitLines } from '../../lib/editor';
import { Skeleton } from '../../components/Skeleton';

interface Q { id?: string; prompt: string; options: string[]; correctIndex: number; explanation?: string | null }
interface Quiz { id?: string; title: string; description?: string | null; passMarkPercent: number; questions: Q[] }
interface Ex { id?: string; prompt: string; starterCode?: string | null; solutionNote?: string | null }
interface Lesson { id?: string; title: string; type: string; estimatedMinutes: number; content: string; codeExamples: { language: string; title: string; code: string }[]; exercises: Ex[]; imageUrls: string[]; videoUrl?: string | null }
interface Mod { id?: string; title: string; summary?: string | null; lessons: Lesson[]; quiz?: Quiz | null }
interface Draft {
  slug: string; title: string; pathKey: string; category: string; summary: string; overview: string; objectives: string[]; prerequisites: string[];
  difficulty: string; estimatedHours: number; coverImageUrl: string | null; badge: string | null; passMarkPercent: number; status: string; roadmapSummary: string | null;
  modules: Mod[]; finalExam?: Quiz | null; projects: { id?: string; title: string; brief: string; deliverables: string[]; isFinal: boolean }[]; resources: { id?: string; title: string; url: string; kind: string }[];
}

const blankLesson = (): Lesson => ({ title: 'New lesson', type: 'READING', estimatedMinutes: 10, content: 'Write the lesson here. Use Markdown: **bold**, `code`, lists and fenced code blocks.', codeExamples: [], exercises: [], imageUrls: [] });
const blankQuestion = (): Q => ({ prompt: 'New question?', options: ['Option A', 'Option B', 'Option C'], correctIndex: 0, explanation: '' });
const blankQuiz = (title: string): Quiz => ({ title, passMarkPercent: 70, questions: [blankQuestion()] });
const blankCourse = (): Draft => ({ slug: '', title: '', pathKey: '', category: 'Development', summary: '', overview: '', objectives: [''], prerequisites: [], difficulty: 'BEGINNER', estimatedHours: 10, coverImageUrl: null, badge: null, passMarkPercent: 70, status: 'DRAFT', roadmapSummary: null,
  modules: [{ title: 'Introduction', summary: '', lessons: [blankLesson()], quiz: blankQuiz('Introduction quiz') }], finalExam: null, projects: [], resources: [] });

// Prepare the draft for the API: trim blank lines, turn empty optional values into null/undefined.
function toPayload(d: Draft) {
  const quiz = (q?: Quiz | null) => q ? { ...q, description: q.description || undefined, questions: q.questions.map((x) => ({ ...x, options: cleanLines(x.options), explanation: x.explanation || undefined })) } : undefined;
  return {
    ...d, pathKey: d.pathKey || d.slug, objectives: cleanLines(d.objectives), prerequisites: cleanLines(d.prerequisites), coverImageUrl: d.coverImageUrl?.trim() || null, badge: d.badge?.trim() || null, roadmapSummary: d.roadmapSummary?.trim() || null,
    modules: d.modules.map((m) => ({ ...m, summary: m.summary || undefined, quiz: quiz(m.quiz), lessons: m.lessons.map((l) => ({ ...l, videoUrl: l.videoUrl?.trim() || null, imageUrls: cleanLines(l.imageUrls), exercises: l.exercises.map((e) => ({ ...e, starterCode: e.starterCode || undefined, solutionNote: e.solutionNote || undefined })) })) })),
    finalExam: quiz(d.finalExam), projects: d.projects.map((p) => ({ ...p, deliverables: cleanLines(p.deliverables) })),
  };
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) { return <label className={`block text-sm ${wide ? 'sm:col-span-2' : ''}`}><span className="mb-1 block text-[var(--muted)]">{label}</span>{children}</label>; }
function Box({ title, children, defaultOpen = false, actions }: { title: string; children: ReactNode; defaultOpen?: boolean; actions?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03]">
      <div className="flex items-center justify-between gap-2 px-4 py-3"><button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left font-semibold" onClick={() => setOpen(!open)} aria-expanded={open}><ChevronDown size={16} className={`shrink-0 transition-transform ${open ? '' : '-rotate-90'}`} /><span className="truncate">{title}</span></button>{actions}</div>
      {open && <div className="border-t border-white/10 p-4">{children}</div>}
    </div>
  );
}
function Mini({ onUp, onDown, onDelete, label }: { onUp?: () => void; onDown?: () => void; onDelete: () => void; label: string }) {
  const b = 'grid h-8 w-8 place-items-center rounded-lg border border-white/15 hover:border-brand-bright';
  return <span className="flex shrink-0 gap-1">{onUp && <button type="button" className={b} onClick={onUp} aria-label={`Move ${label} up`}><ArrowUp size={14} /></button>}{onDown && <button type="button" className={b} onClick={onDown} aria-label={`Move ${label} down`}><ArrowDown size={14} /></button>}<button type="button" className={`${b} hover:!border-red-400`} onClick={onDelete} aria-label={`Delete ${label}`}><Trash2 size={14} /></button></span>;
}

function QuizEditor({ quiz, onChange }: { quiz: Quiz; onChange: (q: Quiz) => void }) {
  const set = (patch: Partial<Quiz>) => onChange({ ...quiz, ...patch });
  const setQ = (i: number, patch: Partial<Q>) => set({ questions: quiz.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)) });
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3"><Field label="Quiz title" wide><input className="input" value={quiz.title} onChange={(e) => set({ title: e.target.value })} /></Field><Field label="Pass mark (%)"><input className="input" type="number" min={1} max={100} value={quiz.passMarkPercent} onChange={(e) => set({ passMarkPercent: Number(e.target.value) })} /></Field></div>
      {quiz.questions.map((q, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-white/10 p-3">
          <div className="flex items-center justify-between"><b className="text-sm">Question {i + 1}</b><Mini label={`question ${i + 1}`} onUp={() => set({ questions: moveItem(quiz.questions, i, -1) })} onDown={() => set({ questions: moveItem(quiz.questions, i, 1) })} onDelete={() => set({ questions: removeAt(quiz.questions, i) })} /></div>
          <input className="input" aria-label="Question text" value={q.prompt} onChange={(e) => setQ(i, { prompt: e.target.value })} />
          <Field label="Answer options (one per line, at least 2)"><textarea className="input font-mono text-sm" rows={4} value={joinLines(q.options)} onChange={(e) => setQ(i, { options: splitLines(e.target.value) })} /></Field>
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]"><Field label="Correct option"><select className="input" value={q.correctIndex} onChange={(e) => setQ(i, { correctIndex: Number(e.target.value) })}>{q.options.map((o, k) => <option key={k} value={k}>{k + 1}. {o.slice(0, 24)}</option>)}</select></Field>
            <Field label="Explanation shown after answering"><input className="input" value={q.explanation ?? ''} onChange={(e) => setQ(i, { explanation: e.target.value })} /></Field></div>
        </div>))}
      <button type="button" className="btn btn-ghost !py-2" onClick={() => set({ questions: [...quiz.questions, blankQuestion()] })}><Plus size={14} />Add question</button>
    </div>
  );
}

function LessonEditor({ l, onChange }: { l: Lesson; onChange: (l: Lesson) => void }) {
  const set = (p: Partial<Lesson>) => onChange({ ...l, ...p });
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_120px_120px]"><Field label="Lesson title"><input className="input" value={l.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Minutes"><input className="input" type="number" min={1} max={240} value={l.estimatedMinutes} onChange={(e) => set({ estimatedMinutes: Number(e.target.value) })} /></Field>
        <Field label="Type"><select className="input" value={l.type} onChange={(e) => set({ type: e.target.value })}>{['READING', 'VIDEO', 'EXERCISE', 'QUIZ', 'PROJECT'].map((t) => <option key={t}>{t}</option>)}</select></Field></div>
      <Field label="Lesson content (Markdown; at least 20 characters)"><textarea className="input min-h-[200px] font-mono text-sm" value={l.content} onChange={(e) => set({ content: e.target.value })} /></Field>
      <div className="grid gap-3 sm:grid-cols-2"><Field label="Video URL (optional)"><input className="input" value={l.videoUrl ?? ''} onChange={(e) => set({ videoUrl: e.target.value })} placeholder="https://..." /></Field>
        <Field label="Image URLs (one per line)"><textarea className="input" rows={2} value={joinLines(l.imageUrls)} onChange={(e) => set({ imageUrls: splitLines(e.target.value) })} /></Field></div>
      <div className="space-y-3"><b className="text-sm">Code examples</b>{l.codeExamples.map((c, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-white/10 p-3"><div className="flex gap-2"><input className="input !w-32" aria-label="Language" placeholder="language" value={c.language} onChange={(e) => set({ codeExamples: l.codeExamples.map((x, k) => (k === i ? { ...x, language: e.target.value } : x)) })} />
          <input className="input" aria-label="Example title" placeholder="Title" value={c.title} onChange={(e) => set({ codeExamples: l.codeExamples.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)) })} />
          <Mini label={`example ${i + 1}`} onDelete={() => set({ codeExamples: removeAt(l.codeExamples, i) })} /></div>
          <textarea className="input min-h-[110px] font-mono text-sm" aria-label="Code" value={c.code} onChange={(e) => set({ codeExamples: l.codeExamples.map((x, k) => (k === i ? { ...x, code: e.target.value } : x)) })} /></div>))}
        <button type="button" className="btn btn-ghost !py-2" onClick={() => set({ codeExamples: [...l.codeExamples, { language: 'text', title: 'Example', code: '' }] })}><Plus size={14} />Add code example</button></div>
      <div className="space-y-3"><b className="text-sm">Practice exercises</b>{l.exercises.map((e, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-white/10 p-3"><div className="flex gap-2"><input className="input" aria-label="Exercise prompt" placeholder="What should the student do?" value={e.prompt} onChange={(ev) => set({ exercises: l.exercises.map((x, k) => (k === i ? { ...x, prompt: ev.target.value } : x)) })} /><Mini label={`exercise ${i + 1}`} onDelete={() => set({ exercises: removeAt(l.exercises, i) })} /></div>
          <textarea className="input font-mono text-sm" rows={3} aria-label="Starter code" placeholder="Starter code (optional)" value={e.starterCode ?? ''} onChange={(ev) => set({ exercises: l.exercises.map((x, k) => (k === i ? { ...x, starterCode: ev.target.value } : x)) })} />
          <input className="input" aria-label="Hint" placeholder="Hint or solution note (optional)" value={e.solutionNote ?? ''} onChange={(ev) => set({ exercises: l.exercises.map((x, k) => (k === i ? { ...x, solutionNote: ev.target.value } : x)) })} /></div>))}
        <button type="button" className="btn btn-ghost !py-2" onClick={() => set({ exercises: [...l.exercises, { prompt: '' }] })}><Plus size={14} />Add exercise</button></div>
    </div>
  );
}

export default function CourseEditor() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const nav = useNavigate();
  const [d, setD] = useState<Draft | null>(isNew ? blankCourse() : null);
  const [loadErr, setLoadErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (isNew) return;
    api<{ content: Draft }>(`/admin/courses/${id}`).then((r) => setD(r.content)).catch((e) => setLoadErr(e instanceof Error ? e.message : 'Could not load the course.'));
  }, [id, isNew]);

  if (loadErr) return <main className="container-x pt-32"><p role="alert" className="text-red-300">{loadErr}</p><Link to="/admin" className="text-brand-bright">Back to admin</Link></main>;
  if (!d) return <main className="container-x space-y-4 pt-32"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64 w-full" /></main>;

  const set = (p: Partial<Draft>) => setD({ ...d, ...p });
  const setMod = (i: number, p: Partial<Mod>) => set({ modules: d.modules.map((m, k) => (k === i ? { ...m, ...p } : m)) });
  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      if (isNew) { const r = await api<{ id: string }>('/admin/courses', { method: 'POST', body: toPayload(d) }); nav(`/admin/courses/${r.id}`, { replace: true }); }
      else { await api(`/admin/courses/${id}`, { method: 'PUT', body: toPayload(d) }); const fresh = await api<{ content: Draft }>(`/admin/courses/${id}`); setD(fresh.content); }
      setMsg({ ok: true, text: 'Saved. Students keep their progress on lessons that still exist.' });
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : 'Could not save.' }); } finally { setSaving(false); }
  };

  return (
    <main className="container-x max-w-5xl pb-32 pt-24">
      <Link to="/admin" className="flex items-center gap-2 text-sm text-[var(--muted)] hover:text-white"><ArrowLeft size={14} />Back to admin dashboard</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-3xl font-bold">{isNew ? 'New course' : `Edit: ${d.title}`}</h1>
        <button className="btn btn-primary" onClick={save} disabled={saving}><Save size={16} />{saving ? 'Saving...' : 'Save course'}</button></div>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-4 rounded-xl p-3 text-sm ${msg.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>{msg.text}</p>}

      <div className="mt-6 space-y-4">
        <Box title="Course details" defaultOpen>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title"><input className="input" value={d.title} onChange={(e) => set({ title: e.target.value, ...(isNew && { slug: slugify(e.target.value), pathKey: slugify(e.target.value) }) })} /></Field>
            <Field label="Slug (web address)"><input className="input" value={d.slug} onChange={(e) => set({ slug: e.target.value })} /></Field>
            <Field label="Category"><input className="input" value={d.category} onChange={(e) => set({ category: e.target.value })} /></Field>
            <Field label="Level"><select className="input" value={d.difficulty} onChange={(e) => set({ difficulty: e.target.value })}><option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option></select></Field>
            <Field label="Estimated hours"><input className="input" type="number" min={1} value={d.estimatedHours} onChange={(e) => set({ estimatedHours: Number(e.target.value) })} /></Field>
            <Field label="Final exam pass mark (%)"><input className="input" type="number" min={1} max={100} value={d.passMarkPercent} onChange={(e) => set({ passMarkPercent: Number(e.target.value) })} /></Field>
            <Field label="Status"><select className="input" value={d.status} onChange={(e) => set({ status: e.target.value })}><option value="DRAFT">Draft (hidden)</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></select></Field>
            <Field label="Badge (optional, e.g. New)"><input className="input" value={d.badge ?? ''} onChange={(e) => set({ badge: e.target.value })} /></Field>
            <Field label="Cover image URL (optional)" wide><input className="input" value={d.coverImageUrl ?? ''} onChange={(e) => set({ coverImageUrl: e.target.value })} placeholder="https://..." /></Field>
            <Field label="Short summary (10 to 300 characters)" wide><input className="input" value={d.summary} onChange={(e) => set({ summary: e.target.value })} /></Field>
            <Field label="Overview (blank line between paragraphs)" wide><textarea className="input" rows={5} value={d.overview} onChange={(e) => set({ overview: e.target.value })} /></Field>
            <Field label="Learning objectives (one per line)"><textarea className="input" rows={5} value={joinLines(d.objectives)} onChange={(e) => set({ objectives: splitLines(e.target.value) })} /></Field>
            <Field label="Prerequisites (one per line)"><textarea className="input" rows={5} value={joinLines(d.prerequisites)} onChange={(e) => set({ prerequisites: splitLines(e.target.value) })} /></Field>
            <Field label="Roadmap summary (optional)" wide><input className="input" value={d.roadmapSummary ?? ''} onChange={(e) => set({ roadmapSummary: e.target.value })} /></Field>
          </div>
        </Box>

        <h2 className="pt-4 font-display text-xl font-semibold">Roadmap stages, lessons and quizzes</h2>
        {d.modules.map((m, mi) => (
          <Box key={mi} title={`Stage ${mi + 1}: ${m.title || 'Untitled'}`} actions={<Mini label={`stage ${mi + 1}`} onUp={() => set({ modules: moveItem(d.modules, mi, -1) })} onDown={() => set({ modules: moveItem(d.modules, mi, 1) })} onDelete={() => window.confirm('Delete this stage and its lessons?') && set({ modules: removeAt(d.modules, mi) })} />}>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Stage title"><input className="input" value={m.title} onChange={(e) => setMod(mi, { title: e.target.value })} /></Field><Field label="Stage summary"><input className="input" value={m.summary ?? ''} onChange={(e) => setMod(mi, { summary: e.target.value })} /></Field></div>
            <div className="mt-4 space-y-3">{m.lessons.map((l, li) => (
              <Box key={li} title={`Lesson ${li + 1}: ${l.title || 'Untitled'}`} actions={<Mini label={`lesson ${li + 1}`} onUp={() => setMod(mi, { lessons: moveItem(m.lessons, li, -1) })} onDown={() => setMod(mi, { lessons: moveItem(m.lessons, li, 1) })} onDelete={() => window.confirm('Delete this lesson? Student progress on it is removed.') && setMod(mi, { lessons: removeAt(m.lessons, li) })} />}>
                <LessonEditor l={l} onChange={(nl) => setMod(mi, { lessons: m.lessons.map((x, k) => (k === li ? nl : x)) })} /></Box>))}
              <button type="button" className="btn btn-ghost !py-2" onClick={() => setMod(mi, { lessons: [...m.lessons, blankLesson()] })}><Plus size={14} />Add lesson</button></div>
            <div className="mt-5"><Box title={m.quiz ? `Stage quiz: ${m.quiz.title}` : 'Stage quiz (none)'} actions={m.quiz ? <button type="button" className="text-xs text-red-300" onClick={() => setMod(mi, { quiz: null })}>Remove quiz</button> : <button type="button" className="text-xs text-brand-bright" onClick={() => setMod(mi, { quiz: blankQuiz(`${m.title} quiz`) })}>Add quiz</button>}>
              {m.quiz && <QuizEditor quiz={m.quiz} onChange={(q) => setMod(mi, { quiz: q })} />}</Box></div>
          </Box>))}
        <button type="button" className="btn btn-ghost" onClick={() => set({ modules: [...d.modules, { title: 'New stage', summary: '', lessons: [blankLesson()], quiz: blankQuiz('New stage quiz') }] })}><Plus size={16} />Add stage</button>

        <Box title={d.finalExam ? `Final exam: ${d.finalExam.title}` : 'Final exam (none)'} actions={d.finalExam ? <button type="button" className="text-xs text-red-300" onClick={() => set({ finalExam: null })}>Remove</button> : <button type="button" className="text-xs text-brand-bright" onClick={() => set({ finalExam: blankQuiz(`${d.title || 'Course'}: final exam`) })}>Add final exam</button>}>
          {d.finalExam && <QuizEditor quiz={d.finalExam} onChange={(q) => set({ finalExam: q })} />}</Box>

        <Box title={`Projects (${d.projects.length})`}>
          <div className="space-y-4">{d.projects.map((p, i) => (
            <div key={i} className="space-y-3 rounded-xl border border-white/10 p-3"><div className="flex items-center gap-3"><input className="input" aria-label="Project title" value={p.title} onChange={(e) => set({ projects: d.projects.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)) })} />
              <label className="flex shrink-0 items-center gap-2 text-sm"><input type="checkbox" checked={p.isFinal} onChange={(e) => set({ projects: d.projects.map((x, k) => (k === i ? { ...x, isFinal: e.target.checked } : x)) })} />Final project</label><Mini label={`project ${i + 1}`} onDelete={() => set({ projects: removeAt(d.projects, i) })} /></div>
              <textarea className="input" rows={3} aria-label="Project brief" value={p.brief} onChange={(e) => set({ projects: d.projects.map((x, k) => (k === i ? { ...x, brief: e.target.value } : x)) })} />
              <Field label="Deliverables (one per line)"><textarea className="input" rows={3} value={joinLines(p.deliverables)} onChange={(e) => set({ projects: d.projects.map((x, k) => (k === i ? { ...x, deliverables: splitLines(e.target.value) } : x)) })} /></Field></div>))}
            <button type="button" className="btn btn-ghost !py-2" onClick={() => set({ projects: [...d.projects, { title: 'New project', brief: 'Describe what the student should build.', deliverables: [''], isFinal: false }] })}><Plus size={14} />Add project</button></div>
        </Box>

        <Box title={`Resources (${d.resources.length})`}>
          <div className="space-y-3">{d.resources.map((r, i) => (
            <div key={i} className="flex flex-wrap gap-2"><input className="input !w-48 flex-1" aria-label="Resource title" value={r.title} onChange={(e) => set({ resources: d.resources.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)) })} />
              <input className="input !w-64 flex-[2]" aria-label="Resource URL" value={r.url} onChange={(e) => set({ resources: d.resources.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)) })} />
              <select className="input !w-28" aria-label="Resource kind" value={r.kind} onChange={(e) => set({ resources: d.resources.map((x, k) => (k === i ? { ...x, kind: e.target.value } : x)) })}>{['article', 'docs', 'video', 'book'].map((k) => <option key={k}>{k}</option>)}</select><Mini label={`resource ${i + 1}`} onDelete={() => set({ resources: removeAt(d.resources, i) })} /></div>))}
            <button type="button" className="btn btn-ghost !py-2" onClick={() => set({ resources: [...d.resources, { title: '', url: 'https://', kind: 'article' }] })}><Plus size={14} />Add resource</button></div>
        </Box>
      </div>
      <div className="mt-8"><button className="btn btn-primary" onClick={save} disabled={saving}><Save size={16} />{saving ? 'Saving...' : 'Save course'}</button></div>
    </main>
  );
}
