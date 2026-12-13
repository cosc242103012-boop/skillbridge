import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import SubPage from '../../components/dashboard/SubPage';
import { Field, TextArea } from '../../components/Field';
import Button from '../../components/Button';
import { Skeleton } from '../../components/Skeleton';
import { ErrorBox } from '../../components/opportunity/parts';
import { api } from '../../lib/api';
import { errorText, fieldErrors } from '../../lib/forms';
import { parseTags, type Opp } from '../../lib/opportunities';

const CATEGORIES = ['Development', 'Design', 'Marketing', 'Data', 'Mobile', 'Programming', 'Business', 'Support'];
const blank = { type: 'JOB', title: '', category: 'Development', location: '', workMode: 'ONSITE', description: '', requirements: '', skills: '', salaryRange: '', stipend: '', durationWeeks: '', deadline: '', status: 'OPEN' };

export default function ListingForm() {
  const { id } = useParams(); const nav = useNavigate(); const editing = !!id;
  const [v, setV] = useState(blank); const [errs, setErrs] = useState<Record<string, string>>({}); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(editing); const [loadErr, setLoadErr] = useState('');
  useEffect(() => {
    if (!id) return; let live = true;
    api<{ listing: Opp }>(`/employer/listings/${id}`).then(({ listing: o }) => live && setV({ type: o.type, title: o.title, category: o.category, location: o.location, workMode: o.workMode, description: o.description, requirements: o.requirements.join('\n'), skills: o.skills.join(', '), salaryRange: o.salaryRange ?? '', stipend: o.stipend ?? '', durationWeeks: o.durationWeeks ? String(o.durationWeeks) : '', deadline: o.deadline ?? '', status: o.status }))
      .catch((e) => live && setLoadErr(errorText(e))).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [id]);
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const intern = v.type === 'INTERNSHIP';

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErrs({}); setMsg(''); setBusy(true);
    const body: Record<string, unknown> = {
      type: v.type, title: v.title, category: v.category, location: v.location, workMode: v.workMode, description: v.description,
      requirements: v.requirements.split('\n').map((s) => s.trim()).filter(Boolean), skills: parseTags(v.skills, 15),
      salaryRange: intern ? '' : v.salaryRange, stipend: intern ? v.stipend : '', durationWeeks: intern && v.durationWeeks ? Number(v.durationWeeks) : null, deadline: v.deadline || null,
    };
    if (!editing) body.status = v.status;
    try { await api(editing ? `/employer/listings/${id}` : '/employer/listings', { method: editing ? 'PATCH' : 'POST', body }); nav('/employer/listings'); }
    catch (er) { setErrs(fieldErrors(er)); setMsg(errorText(er, 'Could not save the listing.')); } finally { setBusy(false); }
  };

  return (
    <SubPage title={editing ? 'Edit listing' : 'New listing'} subtitle="Clear, honest listings get better applications. Students see everything on this page." back="/employer/listings" backLabel="Back to listings">
      {loading && <Skeleton className="h-96" />}{loadErr && <ErrorBox>{loadErr}</ErrorBox>}
      {!loading && !loadErr && (
        <form onSubmit={submit} noValidate className="card grid gap-5 p-6 md:grid-cols-2">
          <div><label htmlFor="type" className="mb-1.5 block text-sm">Type</label><select id="type" className="input" value={v.type} onChange={set('type')}><option value="JOB">Job</option><option value="INTERNSHIP">Internship</option></select>{errs.type && <p role="alert" className="mt-1.5 text-sm text-red-400">{errs.type}</p>}</div>
          <div><label htmlFor="workMode" className="mb-1.5 block text-sm">Work mode</label><select id="workMode" className="input" value={v.workMode} onChange={set('workMode')}><option value="ONSITE">On-site</option><option value="HYBRID">Hybrid</option><option value="REMOTE">Remote</option></select></div>
          <div className="md:col-span-2"><Field id="title" label="Title" placeholder="e.g. Junior Frontend Developer" value={v.title} onChange={set('title')} error={errs.title} /></div>
          <div><Field id="category" label="Category" list="cats" value={v.category} onChange={set('category')} error={errs.category} /><datalist id="cats">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist></div>
          <Field id="location" label="Location" placeholder="City, country, or Remote" value={v.location} onChange={set('location')} error={errs.location} />
          <div className="md:col-span-2"><TextArea id="description" label="Description" rows={7} maxLength={5000} value={v.description} onChange={set('description')} error={errs.description} /></div>
          <div className="md:col-span-2"><TextArea id="requirements" label="Requirements (one per line)" rows={4} value={v.requirements} onChange={set('requirements')} error={errs.requirements} /></div>
          <div className="md:col-span-2"><Field id="skills" label="Skills (comma separated, up to 15)" placeholder="React, TypeScript, Git" hint="Students see how well their own skills match these." value={v.skills} onChange={set('skills')} error={errs.skills} /></div>
          {intern ? <>
            <Field id="durationWeeks" label="Duration (weeks)" type="number" min={1} max={52} value={v.durationWeeks} onChange={set('durationWeeks')} error={errs.durationWeeks} />
            <Field id="stipend" label="Stipend (optional)" placeholder="e.g. PKR 30,000 per month" value={v.stipend} onChange={set('stipend')} error={errs.stipend} /></>
            : <div className="md:col-span-2"><Field id="salaryRange" label="Salary range (optional)" placeholder="e.g. PKR 90,000 - 140,000 per month" value={v.salaryRange} onChange={set('salaryRange')} error={errs.salaryRange} /></div>}
          <Field id="deadline" label="Application deadline (optional)" type="date" value={v.deadline} onChange={set('deadline')} error={errs.deadline} hint="The listing stays open through the end of this day." />
          {!editing && <div><label htmlFor="status" className="mb-1.5 block text-sm">When to publish</label><select id="status" className="input" value={v.status} onChange={set('status')}><option value="OPEN">Publish now</option><option value="DRAFT">Save as draft</option></select></div>}
          <div className="flex flex-wrap items-center gap-4 md:col-span-2"><Button type="submit">{busy ? 'Saving…' : editing ? 'Save changes' : v.status === 'OPEN' ? 'Publish listing' : 'Save draft'}</Button>{msg && <span role="alert" className="text-sm text-red-300">{msg}</span>}</div>
        </form>)}
    </SubPage>
  );
}
