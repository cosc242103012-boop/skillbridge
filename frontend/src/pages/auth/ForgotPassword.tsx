import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import AuthShell from './AuthShell';
import Button from '../../components/Button';
import { Field } from '../../components/Field';
import { api, ApiError } from '../../lib/api';
import { validateLogin } from '../../lib/validate';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | { emailEnabled: boolean }>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    if (validateLogin({ email, password: 'x' }).email) { setError('Enter a valid email address.'); return; }
    setBusy(true);
    try { const r = await api<{ emailEnabled: boolean }>('/auth/forgot-password', { method: 'POST', body: { email: email.trim() } }); setDone(r); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not send the request.'); } finally { setBusy(false); }
  };
  return (
    <AuthShell title="Forgot your password?" subtitle="We will help you choose a new one.">
      {done ? (
        <div role="status" className="space-y-4 text-sm">
          {done.emailEnabled
            ? <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-emerald-200">If an account exists for that email, a reset link is on its way. It works for one hour. Check your spam folder if it does not arrive.</p>
            : <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-amber-100">Automatic reset emails are not set up on this site yet. Please <Link className="underline" to="/contact">contact an administrator</Link> and ask for a one-time reset link.</p>}
          <Link to="/login" className="text-brand-bright">Back to log in</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5">
          <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">{error}</p>}
          <Button type="submit" className="w-full justify-center">{busy ? 'Sending…' : 'Send reset link'}</Button>
          <p className="text-sm text-[var(--muted)]"><Link className="text-brand-bright" to="/login">Back to log in</Link></p>
        </form>
      )}
    </AuthShell>
  );
}
