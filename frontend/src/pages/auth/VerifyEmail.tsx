import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthShell from './AuthShell';
import Button from '../../components/Button';
import { api, ApiError } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';

// The emailed link opens this page. Confirming needs a BUTTON press (a POST), so mail scanners that open links cannot use up the link.
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const check = useFetch<{ valid: boolean }>(token ? `/auth/verify-email/check?token=${encodeURIComponent(token)}` : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const confirm = async () => {
    setBusy(true); setError('');
    try { await api('/auth/verify-email', { method: 'POST', body: { token } }); setDone(true); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not confirm your email.'); } finally { setBusy(false); }
  };
  const invalid = !token || (check.data && !check.data.valid);
  return (
    <AuthShell title="Confirm your email" subtitle="This keeps your SkillBridge account secure.">
      {done ? (
        <div role="status" className="space-y-4 text-sm"><p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-emerald-100">Your email address is confirmed. You can log in now.</p><Button to="/login">Go to log in</Button></div>
      ) : check.loading ? <p className="text-[var(--muted)]">Checking your link…</p>
        : invalid || check.error ? (
          <div role="alert" className="space-y-4 text-sm"><p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-red-300">{check.error && !invalid ? check.error : 'This link is invalid or has expired.'}</p><p className="text-[var(--muted)]">Try to <Link className="text-brand-bright" to="/login">log in</Link>; you will be offered a new confirmation link.</p></div>
        ) : (
          <div className="space-y-4 text-sm">
            <p className="text-[var(--muted)]">Press the button to confirm that this is your email address.</p>
            {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-red-300">{error}</p>}
            <Button onClick={confirm} className="w-full justify-center">{busy ? 'Confirming…' : 'Confirm my email'}</Button>
          </div>
        )}
    </AuthShell>
  );
}
