import { FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Building2, GraduationCap } from 'lucide-react';
import AuthShell from './AuthShell';
import Button from '../../components/Button';
import { Field } from '../../components/Field';
import { dashboardPath, useAuth } from '../../context/AuthContext';
import { api, ApiError } from '../../lib/api';
import { useSiteSettings } from '../../lib/useShared';
import { passwordScore, validateRegister, type Errors } from '../../lib/validate';

type RoleChoice = 'STUDENT' | 'EMPLOYER';
const strengthLabel = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];

export default function Register() {
  const { user, register } = useAuth();
  const nav = useNavigate();
  const [role, setRole] = useState<RoleChoice>('STUDENT');
  const [v, setV] = useState({ fullName: '', email: '', password: '', companyName: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<null | { email: string; emailSent: boolean }>(null);
  const [resent, setResent] = useState(false);
  const { data: site } = useSiteSettings();
  if (user) return <Navigate to={dashboardPath(user.role)} replace />;
  const score = passwordScore(v.password);
  const paused = !!site && (role === 'STUDENT' ? !site.studentRegistration : !site.employerRegistration);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setFormError('');
    const errs = validateRegister({ role, ...v }); setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const u = await register({ role, fullName: v.fullName.trim(), email: v.email.trim(), password: v.password, ...(role === 'EMPLOYER' ? { companyName: v.companyName.trim() } : {}) });
      if ('verificationRequired' in u) { setPending({ email: u.email, emailSent: u.emailSent }); return; }
      nav(dashboardPath(u.user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, m]) => [k, m[0]])));
      setFormError(err instanceof ApiError ? err.message : 'Could not create your account.');
    } finally { setBusy(false); }
  };
  const resend = async () => { try { await api('/auth/resend-verification', { method: 'POST', body: { email: pending!.email } }); setResent(true); } catch { setResent(false); } };
  if (pending) return (
    <AuthShell title="Check your email" subtitle="One more step to finish creating your account.">
      <div role="status" className="space-y-4 text-sm">
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-emerald-100">{pending.emailSent ? <>We sent a confirmation link to <b>{pending.email}</b>. It works for 24 hours. Open it, press the confirm button, then log in.</> : <>Your account was created, but the confirmation email could not be sent right now. Use the button below to try again.</>}</p>
        <button onClick={resend} className="rounded-full border border-white/20 px-4 py-2 hover:bg-white/10">Send the link again</button>
        {resent && <p className="text-[var(--muted)]">If that address needs confirming, a new link is on its way (you can ask once a minute).</p>}
        <p><Link className="text-brand-bright" to="/login">Go to log in</Link></p>
      </div>
    </AuthShell>
  );
  const tab = (r: RoleChoice, label: string, Icon: typeof Building2) => (
    <button type="button" onClick={() => setRole(r)} aria-pressed={role === r} className="relative flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium">
      {role === r && <motion.span layoutId="role-tab" className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand to-brand-purple" transition={{ duration: 0.4 }} />}
      <span className="relative flex items-center gap-2"><Icon size={16} />{label}</span>
    </button>
  );
  return (
    <AuthShell title="Create your account" subtitle="Choose how you will use SkillBridge.">
      <div className="mb-6 flex gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">{tab('STUDENT', "I'm a student", GraduationCap)}{tab('EMPLOYER', "I'm hiring", Building2)}</div>
      {paused && <p role="status" className="mb-5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">New {role === 'STUDENT' ? 'student' : 'employer'} sign-ups are paused right now. You can still <Link className="underline" to="/login">log in</Link> or <Link className="underline" to="/contact">contact us</Link>.</p>}
      <form onSubmit={submit} noValidate className="space-y-5">
        <Field id="fullName" label="Full name" autoComplete="name" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} error={errors.fullName} />
        {role === 'EMPLOYER' && <Field id="companyName" label="Company name" value={v.companyName} onChange={(e) => setV({ ...v, companyName: e.target.value })} error={errors.companyName} />}
        <Field id="email" label="Email" type="email" autoComplete="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} error={errors.email} />
        <div>
          <Field id="password" label="Password" type="password" autoComplete="new-password" hint="At least 10 characters, with a letter and a number." value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} error={errors.password} />
          {v.password && <div className="mt-2"><div className="h-1.5 overflow-hidden rounded bg-white/10"><motion.div className="h-full bg-gradient-to-r from-brand to-brand-purple" animate={{ width: `${(score / 4) * 100}%` }} transition={{ duration: 0.4 }} /></div><p className="mt-1 text-xs text-[var(--muted)]">Strength: {strengthLabel[score]}</p></div>}
        </div>
        {formError && !Object.keys(errors).length && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">{formError}</p>}
        <Button type="submit" className={`w-full justify-center ${paused ? 'opacity-50' : ''}`}>{busy ? 'Creating account…' : 'Create account'}</Button>
      </form>
      <p className="mt-6 text-sm text-[var(--muted)]">Already registered? <Link className="text-brand-bright" to="/login">Log in</Link></p>
    </AuthShell>
  );
}
