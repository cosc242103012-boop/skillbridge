import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthShell from './AuthShell';
import Button from '../../components/Button';
import { Field } from '../../components/Field';
import { api, ApiError } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { validateNewPassword, type Errors } from '../../lib/validate';

// Used for password resets AND for first-time setup of accounts an administrator created.
export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const check = useFetch<{ valid: boolean }>(token ? `/auth/reset-password/check?token=${encodeURIComponent(token)}` : null);
  const [v, setV] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    const errs = validateNewPassword(v); setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try { await api('/auth/reset-password', { method: 'POST', body: { token, password: v.password } }); setDone(true); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save the new password.'); } finally { setBusy(false); }
  };
  const invalid = !token || (check.data && !check.data.valid);
  return (
    <AuthShell title="Choose a password" subtitle="Pick a password you do not use anywhere else.">
      {done ? (
        <div role="status" className="space-y-4 text-sm"><p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-emerald-200">Your password is saved and every other session was signed out.</p><Button to="/login">Go to log in</Button></div>
      ) : check.loading ? <p className="text-[var(--muted)]">Checking your link…</p>
        : invalid || check.error ? (
          <div role="alert" className="space-y-4 text-sm"><p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-red-300">{check.error && !invalid ? check.error : 'This link is invalid or has expired.'}</p><p className="text-[var(--muted)]"><Link className="text-brand-bright" to="/forgot-password">Request a new link</Link></p></div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5">
            <Field id="password" label="New password" type="password" autoComplete="new-password" hint="At least 10 characters, with a letter and a number." value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} error={errors.password} />
            <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password" value={v.confirm} onChange={(e) => setV({ ...v, confirm: e.target.value })} error={errors.confirm} />
            {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">{error}</p>}
            <Button type="submit" className="w-full justify-center">{busy ? 'Saving…' : 'Save password'}</Button>
          </form>
        )}
    </AuthShell>
  );
}
