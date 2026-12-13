import { FormEvent, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Badge, EmptyState } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../lib/api';
import { siteSettingsLoader } from '../../lib/publicStats';
import { useFetch } from '../../lib/useFetch';

interface Settings { studentRegistration: boolean; employerRegistration: boolean; contactForm: boolean; requireEmailVerification: boolean; announcement: string }
interface RoleInfo { role: string; label: string; users: number; can: string[]; cannot: string[] }
interface AuditRow { id: string; action: string; actorName: string | null; detail: string | null; createdAt: string }
interface Res { mailConfigured: boolean; settings: Settings; roles: RoleInfo[]; audit: AuditRow[] }
const actionLabel: Record<string, string> = { 'user.create': 'Created a user', 'user.role': 'Changed a role', 'user.status': 'Changed account status', 'user.reset_link': 'Issued a reset link', 'user.password_reset': 'Password was reset', 'user.email_verified': 'Email address confirmed', 'settings.update': 'Changed settings' };

function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <span><b className="block text-sm">{label}</b><span className="text-xs text-[var(--muted)]">{hint}</span></span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#3478F6]" />
    </label>
  );
}

export default function AdminSettings() {
  const { data, loading, error, reload } = useFetch<Res>('/admin/settings');
  const [s, setS] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { if (data) setS(data.settings); }, [data]);
  if (loading && !data) return <Skeleton className="h-40" />;
  if (error || !data || !s) return <p role="alert" className="text-sm text-red-300">{error ?? 'Could not load settings.'}</p>;
  const dirty = JSON.stringify(s) !== JSON.stringify(data.settings);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(''); setErr('');
    try { await api('/admin/settings', { method: 'PUT', body: s }); siteSettingsLoader.reset(); setMsg('Settings saved. The public site picks them up on the next page load.'); await reload(); }
    catch (x) { setErr(x instanceof Error ? x.message : 'Could not save.'); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-8">
      <form onSubmit={save} className="space-y-3">
        <Toggle id="st-students" label="Student registration" hint="When off, visitors cannot create student accounts. Existing users are not affected." checked={s.studentRegistration} onChange={(v) => setS({ ...s, studentRegistration: v })} />
        <Toggle id="st-employers" label="Employer registration" hint="When off, visitors cannot create employer accounts." checked={s.employerRegistration} onChange={(v) => setS({ ...s, employerRegistration: v })} />
        <Toggle id="st-contact" label="Contact form" hint="When off, the public contact form is hidden and the server rejects messages." checked={s.contactForm} onChange={(v) => setS({ ...s, contactForm: v })} />
        <Toggle id="st-verify" label="Require email verification for new sign-ups" hint={data.mailConfigured ? 'New accounts must open the emailed link before they can log in. Existing accounts are not affected.' : 'Email delivery is not configured on the server (MAIL_DRIVER), so this has no effect until it is. Nobody is locked out in the meantime.'} checked={s.requireEmailVerification} onChange={(v) => setS({ ...s, requireEmailVerification: v })} />
        <div><label htmlFor="st-announce" className="mb-1.5 block text-sm font-medium">Site announcement</label><input id="st-announce" className="input" maxLength={240} value={s.announcement} onChange={(e) => setS({ ...s, announcement: e.target.value })} placeholder="Shown as a banner above the navigation. Leave empty for none." /><p className="mt-1 text-xs text-[var(--muted)]">{s.announcement.length}/240</p></div>
        {err && <p role="alert" className="text-sm text-red-300">{err}</p>}{msg && <p role="status" className="text-sm text-emerald-400">{msg}</p>}
        <button type="submit" disabled={!dirty || busy} className="btn btn-primary disabled:opacity-50">{busy ? 'Saving…' : 'Save settings'}</button>
      </form>

      <section aria-labelledby="roles-h"><h3 id="roles-h" className="mb-3 font-display text-base font-semibold">Roles and permissions</h3>
        <p className="mb-3 text-xs text-[var(--muted)]">These permissions are enforced by the server and are shown here for reference. Roles are changed per person in User management.</p>
        <div className="grid gap-4 xl:grid-cols-3">
          {data.roles.map((r) => (
            <div key={r.role} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between"><b>{r.label}</b><Badge>{r.users} {r.users === 1 ? 'user' : 'users'}</Badge></div>
              <ul className="mt-3 space-y-1.5 text-sm">{r.can.map((c) => <li key={c} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-emerald-400" /><span>{c}</span></li>)}</ul>
              <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-sm text-[var(--muted)]">{r.cannot.map((c) => <li key={c} className="flex gap-2"><X size={15} className="mt-0.5 shrink-0 text-red-400" /><span>{c}</span></li>)}</ul>
            </div>))}
        </div>
      </section>

      <section aria-labelledby="audit-h"><h3 id="audit-h" className="mb-3 font-display text-base font-semibold">Recent administrative activity</h3>
        {data.audit.length === 0 ? <EmptyState text="Nothing recorded yet. Role changes, account creation, reset links and settings changes appear here." /> : (
          <div className="overflow-x-auto rounded-2xl border border-white/10"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-white/5 text-[var(--muted)]"><tr><th className="px-4 py-2">When</th><th className="px-4 py-2">Who</th><th className="px-4 py-2">What</th></tr></thead>
            <tbody>{data.audit.map((a) => <tr key={a.id} className="border-t border-white/10"><td className="px-4 py-2 whitespace-nowrap text-[var(--muted)]">{new Date(a.createdAt).toLocaleString()}</td><td className="px-4 py-2">{a.actorName ?? 'System'}</td><td className="px-4 py-2">{actionLabel[a.action] ?? a.action}{a.detail && <span className="text-[var(--muted)]"> · {a.detail}</span>}</td></tr>)}</tbody></table></div>)}
      </section>
    </div>
  );
}
