import { useState } from 'react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/forms';

// Students decide whether verified employers can find them. It is off until the student switches it on.
export default function DiscoverabilityCard({ initial, onSaved }: { initial: { discoverable: boolean; openToWork: boolean }; onSaved: () => void }) {
  const [v, setV] = useState(initial); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const change = async (patch: Partial<typeof v>) => {
    const next = { ...v, ...patch }; setV(next); setBusy(true); setMsg('');
    try { await api('/student/profile', { method: 'PATCH', body: patch }); setMsg('Saved.'); onSaved(); } catch (e) { setV(v); setMsg(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <h3 className="font-display text-lg font-semibold">Who can find you</h3>
      <div className="mt-3 space-y-3 text-sm">
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 accent-[#3478f6]" checked={v.discoverable} disabled={busy} onChange={(e) => void change({ discoverable: e.target.checked })} />
          <span><b>Let verified employers find me in candidate search</b><span className="block text-[var(--muted)]">They can see your name, headline, location, education, skills, certificates and public portfolio link. They never see your email: they can only send you an invitation, which you can dismiss. Turn this off at any time.</span></span></label>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 accent-[#3478f6]" checked={v.openToWork} disabled={busy} onChange={(e) => void change({ openToWork: e.target.checked })} />
          <span><b>I am open to work</b><span className="block text-[var(--muted)]">Employers can filter for students who are looking. Shown on your public portfolio too.</span></span></label>
      </div>
      {msg && <p role="status" className="mt-3 text-sm text-[var(--muted)]">{msg}</p>}
    </div>
  );
}
