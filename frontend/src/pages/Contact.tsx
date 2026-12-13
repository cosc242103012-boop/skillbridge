import { FormEvent, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import Button from '../components/Button';
import { SplitText } from '../components/Reveal';
import { api, ApiError } from '../lib/api';
import { validateContact, type Errors } from '../lib/validate';
import { useSiteSettings } from '../lib/useShared';

const empty = { name: '', email: '', subject: '', message: '', website: '' };

export default function Contact() {
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const { data: site } = useSiteSettings();
  const off = site?.contactForm === false;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setFormError('');
    const errs = validateContact(v); setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api('/contact', { method: 'POST', body: { name: v.name.trim(), email: v.email.trim(), subject: v.subject.trim(), message: v.message.trim(), website: v.website } });
      setSent(true); setV(empty);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, m]) => [k, m[0]])));
      setFormError(err instanceof ApiError ? err.message : 'Could not send your message.');
    } finally { setBusy(false); }
  };
  const field = (id: 'name' | 'email' | 'subject' | 'message', label: string, area = false) => (
    <div><label htmlFor={id} className="mb-1.5 block text-sm">{label}</label>
      {area
        ? <textarea id={id} name={id} rows={5} maxLength={2000} className="input" value={v[id]} onChange={(e) => setV({ ...v, [id]: e.target.value })} aria-invalid={!!errors[id]} aria-describedby={errors[id] ? `${id}-err` : undefined} />
        : <input id={id} name={id} type={id === 'email' ? 'email' : 'text'} autoComplete={id === 'email' ? 'email' : id === 'name' ? 'name' : 'off'} className="input" value={v[id]} onChange={(e) => setV({ ...v, [id]: e.target.value })} aria-invalid={!!errors[id]} aria-describedby={errors[id] ? `${id}-err` : undefined} />}
      <AnimatePresence>{errors[id] && <motion.p id={`${id}-err`} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1.5 text-sm text-red-400" role="alert">{errors[id]}</motion.p>}</AnimatePresence>
    </div>
  );
  return (
    <main className="container-x pt-36">
      <h1 className="text-5xl font-bold"><SplitText text="Contact us" /></h1>
      <p className="mt-4 max-w-xl text-[var(--muted)]">Questions about courses, certificates or hiring? Send a message and an administrator will read it.</p>
      {sent ? (
        <div role="status" className="card mt-10 max-w-xl p-7"><p className="flex items-center gap-2 font-semibold text-emerald-400"><CheckCircle2 size={20} />Message sent</p><p className="mt-2 text-[var(--muted)]">Thank you. Your message has been delivered to the SkillBridge team.</p><div className="mt-5"><Button variant="ghost" onClick={() => setSent(false)}>Send another message</Button></div></div>
      ) : off ? (
        <p role="status" className="card mt-10 max-w-xl p-7 text-[var(--muted)]">The contact form is switched off at the moment. Please try again later.</p>
      ) : (
        <form onSubmit={submit} noValidate className="card mt-10 max-w-xl space-y-5 p-7">
          {field('name', 'Name')}{field('email', 'Email')}{field('subject', 'Subject')}{field('message', 'Message', true)}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Leave this field empty<input tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} /></label></div>
          {formError && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">{formError}</p>}
          <Button type="submit">{busy ? 'Sending…' : 'Send message'}</Button>
        </form>
      )}
    </main>
  );
}
