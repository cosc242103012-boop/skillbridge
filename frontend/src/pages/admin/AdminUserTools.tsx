import { FormEvent, useState } from 'react';
import { Copy, KeyRound, UserPlus } from 'lucide-react';
import { Field } from '../../components/Field';
import { api, ApiError } from '../../lib/api';

export type Role = 'STUDENT' | 'EMPLOYER' | 'ADMIN';
export interface LinkResult { who: string; link: string; expiresAt: string; created?: boolean }

// A one-time link is shown exactly once. Passwords are never typed or displayed by an administrator.
export function LinkBox({ r, onClose }: { r: LinkResult; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(r.link); setCopied(true); } catch { /* user can copy manually */ } };
  return (
    <div role="status" className="mb-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm">
      <p className="font-semibold text-amber-100">{r.created ? `Account created for ${r.who}.` : `Reset link for ${r.who}.`} This link is shown only once.</p>
      <p className="mt-1 text-[var(--muted)]">Send it to them privately. They use it to choose their own password. It expires {new Date(r.expiresAt).toLocaleString()} and works one time.</p>
      <div className="mt-3 flex gap-2"><input readOnly value={r.link} aria-label="One-time link" className="input !py-2 text-xs" onFocus={(e) => e.currentTarget.select()} /><button onClick={copy} className="btn btn-ghost shrink-0"><Copy size={14} />{copied ? 'Copied' : 'Copy'}</button><button onClick={onClose} className="btn btn-ghost shrink-0">Done</button></div>
    </div>
  );
}

export function CreateUser({ onCreated }: { onCreated: (r: LinkResult) => void }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ role: 'STUDENT' as Role, fullName: '', email: '', companyName: '' });
  const [err, setErr] = useState(''); const [fields, setFields] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setFields({});
    const f: Record<string, string> = {};
    if (v.fullName.trim().length < 2) f.fullName = 'Enter the full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) f.email = 'Enter a valid email address.';
    if (v.role === 'EMPLOYER' && v.companyName.trim().length < 2) f.companyName = 'Enter the company name.';
    setFields(f); if (Object.keys(f).length) return;
    setBusy(true);
    try {
      const r = await api<{ user: { fullName: string }; link: string; expiresAt: string }>('/admin/users', { method: 'POST', body: { role: v.role, fullName: v.fullName.trim(), email: v.email.trim(), ...(v.role === 'EMPLOYER' ? { companyName: v.companyName.trim() } : {}) } });
      onCreated({ who: r.user.fullName, link: r.link, expiresAt: r.expiresAt, created: true }); setV({ role: 'STUDENT', fullName: '', email: '', companyName: '' }); setOpen(false);
    } catch (x) {
      if (x instanceof ApiError && x.fields) setFields(Object.fromEntries(Object.entries(x.fields).map(([k, m]) => [k, m[0]])));
      setErr(x instanceof ApiError ? x.message : 'Could not create the account.');
    } finally { setBusy(false); }
  };
  if (!open) return <button onClick={() => setOpen(true)} className="btn btn-primary"><UserPlus size={16} />Add user</button>;
  return (
    <form onSubmit={submit} noValidate className="mb-4 w-full space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="nu-role" className="mb-1.5 block text-sm">Role</label><select id="nu-role" className="input" value={v.role} onChange={(e) => setV({ ...v, role: e.target.value as Role })}><option value="STUDENT">Student</option><option value="EMPLOYER">Employer</option><option value="ADMIN">Administrator</option></select></div>
        <Field id="nu-name" label="Full name" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} error={fields.fullName} />
        <Field id="nu-email" label="Email" type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} error={fields.email} />
        {v.role === 'EMPLOYER' && <Field id="nu-company" label="Company name" value={v.companyName} onChange={(e) => setV({ ...v, companyName: e.target.value })} error={fields.companyName} />}
      </div>
      {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
      <p className="text-xs text-[var(--muted)]">No password is set here. You will get a one-time link to give the person so they choose their own.</p>
      <div className="flex gap-2"><button type="submit" className="btn btn-primary">{busy ? 'Creating…' : 'Create account'}</button><button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">Cancel</button></div>
    </form>
  );
}

export function RowActions({ u, onChanged, onLink }: { u: { id: string; fullName: string; role: Role }; onChanged: () => void; onLink: (r: LinkResult) => void }) {
  const [role, setRole] = useState<Role | ''>(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const options: Role[] = u.role === 'ADMIN' ? ['STUDENT', 'EMPLOYER'] : ['ADMIN'];
  const link = async () => {
    setErr(''); setBusy(true);
    try { const r = await api<{ link: string; expiresAt: string }>(`/admin/users/${u.id}/reset-link`, { method: 'POST' }); onLink({ who: u.fullName, link: r.link, expiresAt: r.expiresAt }); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not create the link.'); } finally { setBusy(false); }
  };
  const apply = async () => {
    if (!role) return;
    if (!window.confirm(`Change ${u.fullName} from ${u.role.toLowerCase()} to ${role.toLowerCase()}? They will be signed out.`)) return;
    setErr(''); setBusy(true);
    try { await api(`/admin/users/${u.id}/role`, { method: 'PATCH', body: { role } }); setRole(''); onChanged(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not change the role.'); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <select aria-label={`New role for ${u.fullName}`} value={role} onChange={(e) => setRole(e.target.value as Role | '')} className="input !w-auto !rounded-full !py-1 text-xs"><option value="">Change role…</option>{options.map((o) => <option key={o} value={o}>{o === 'ADMIN' ? 'Make administrator' : `Make ${o.toLowerCase()}`}</option>)}</select>
      {role && <button disabled={busy} onClick={apply} className="rounded-full bg-brand px-3 py-1 text-xs font-medium">Apply</button>}
      <button disabled={busy} onClick={link} title="Create a one-time password reset link" className="flex items-center gap-1 rounded-full border border-white/20 px-3 py-1 text-xs hover:bg-white/10"><KeyRound size={12} />Reset link</button>
      {err && <span role="alert" className="w-full text-right text-xs text-red-300">{err}</span>}
    </div>
  );
}
