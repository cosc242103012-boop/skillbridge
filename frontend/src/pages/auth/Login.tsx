import { FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from './AuthShell';
import Button from '../../components/Button';
import { Field } from '../../components/Field';
import { dashboardPath, useAuth } from '../../context/AuthContext';
import { api, ApiError } from '../../lib/api';
import { validateLogin, type Errors } from '../../lib/validate';

export default function Login({ admin = false }: { admin?: boolean }) {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [v, setV] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const [resent, setResent] = useState(false);
  if (user) return <Navigate to={dashboardPath(user.role)} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setFormError(''); setUnverified(false); setResent(false);
    const errs = validateLogin(v); setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try { const u = await login(v.email.trim(), v.password, admin); nav(from && from.startsWith(dashboardPath(u.role)) ? from : dashboardPath(u.role), { replace: true }); }
    catch (err) { setFormError(err instanceof ApiError ? err.message : 'Could not sign in.'); setUnverified(err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED'); } finally { setBusy(false); }
  };
  return (
    <AuthShell title={admin ? 'Admin sign in' : 'Welcome back'} subtitle={admin ? 'Restricted area for platform administrators.' : 'Log in as a student or employer to continue.'} aside={admin ? 'Manage the whole platform' : undefined}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <Field id="email" label="Email" type="email" autoComplete="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} error={errors.email} />
        <Field id="password" label="Password" type="password" autoComplete="current-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} error={errors.password} />
        <p className="-mt-2 text-right text-sm"><Link className="text-brand-bright" to="/forgot-password">Forgot password?</Link></p>
        {formError && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">{formError}</p>}
        {unverified && <p className="text-sm"><button type="button" className="text-brand-bright underline" onClick={async () => { try { await api('/auth/resend-verification', { method: 'POST', body: { email: v.email.trim() } }); setResent(true); } catch { setResent(false); } }}>Send the confirmation link again</button>{resent && <span role="status" className="ml-2 text-[var(--muted)]">Done. Check your inbox.</span>}</p>}
        <Button type="submit" className="w-full justify-center">{busy ? 'Signing in…' : 'Log in'}</Button>
      </form>
      <p className="mt-6 text-sm text-[var(--muted)]">
        {admin ? <>Not an admin? <Link className="text-brand-bright" to="/login">Student and employer login</Link></> :
          <>New here? <Link className="text-brand-bright" to="/register">Create an account</Link> · <Link className="text-brand-bright" to="/admin/login">Admin sign in</Link></>}
      </p>
    </AuthShell>
  );
}
