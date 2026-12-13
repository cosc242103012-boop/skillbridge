import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bot, Info, MessageSquarePlus, Send, Sparkles, Trash2, User } from 'lucide-react';
import SubPage from '../../components/dashboard/SubPage';
import { Badge } from '../../components/dashboard/parts';
import { ErrorBox } from '../../components/opportunity/parts';
import { api } from '../../lib/api';
import { errorText } from '../../lib/forms';
import { internalHref, providerNote, SUGGESTED_PROMPTS, type AiStatus, type ChatMessage } from '../../lib/ai';
import { useFetch } from '../../lib/useFetch';

interface ConvItem { id: string; title: string; updatedAt: string }
interface ChatResponse { conversationId: string; title: string | null; reply: { role: 'ASSISTANT'; content: string; source: 'LOCAL_FALLBACK' | 'PROVIDER'; actions: { label: string; href: string }[] }; providerFallback: boolean; providerError: string | null }
const MAX = 1000;

function Bubble({ m }: { m: ChatMessage }) {
  const mine = m.role === 'USER';
  return (
    <li className={`flex gap-3 ${mine ? 'flex-row-reverse' : ''}`}>
      <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${mine ? 'bg-white/10' : 'bg-gradient-to-br from-brand to-brand-purple'}`}>{mine ? <User size={16} /> : <Bot size={16} />}</span>
      <div className={`max-w-[85%] ${mine ? 'text-right' : ''}`}>
        <div className={`whitespace-pre-line rounded-2xl px-4 py-3 text-left text-sm leading-relaxed ${mine ? 'bg-brand/25' : 'border border-white/10 bg-white/[0.05]'}`}><span className="sr-only">{mine ? 'You said: ' : 'Assistant said: '}</span>{m.content}</div>
        {!mine && (
          <div className="mt-2 space-y-2">
            <Badge tone={m.source === 'PROVIDER' ? 'green' : 'blue'}>{m.source === 'PROVIDER' ? 'AI answer' : 'Built-in guidance'}</Badge>
            {m.note && <p className="flex items-start gap-1.5 text-xs text-amber-200"><Info size={13} className="mt-0.5 shrink-0" />{m.note}</p>}
            {m.actions && m.actions.length > 0 && <div className="flex flex-wrap gap-2">{m.actions.map((a) => { const h = internalHref(a.href); return h ? <Link key={a.href} to={h} className="rounded-full border border-brand-bright/40 px-3 py-1 text-xs text-brand-bright hover:bg-brand/20">{a.label}</Link> : null; })}</div>}
          </div>)}
      </div>
    </li>
  );
}

export default function Assistant() {
  const status = useFetch<AiStatus>('/ai/status'); const convs = useFetch<{ conversations: ConvItem[] }>('/ai/conversations');
  const [conversationId, setConversationId] = useState<string | null>(null); const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState(''); const [sending, setSending] = useState(false); const [error, setError] = useState('');
  const [sp, setSp] = useSearchParams(); const startedWith = useRef(false);
  const endRef = useRef<HTMLDivElement>(null); const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, sending]);

  const open = async (id: string) => {
    setError('');
    try { const r = await api<{ messages: { id: string; role: 'USER' | 'ASSISTANT'; content: string; source: ChatMessage['source'] }[] }>(`/ai/conversations/${id}`); setConversationId(id); setMessages(r.messages); } catch (e) { setError(errorText(e)); }
  };
  const fresh = () => { setConversationId(null); setMessages([]); setError(''); setText(''); inputRef.current?.focus(); };
  const remove = async (c: ConvItem) => {
    if (!window.confirm(`Delete the chat "${c.title}"?`)) return;
    try { await api(`/ai/conversations/${c.id}`, { method: 'DELETE' }); if (c.id === conversationId) fresh(); convs.reload(); } catch (e) { setError(errorText(e)); }
  };
  const send = async (raw: string) => {
    const message = raw.trim(); if (!message || sending) return;
    setError(''); setSending(true); setText(''); setMessages((m) => [...m, { id: `tmp-${Date.now()}`, role: 'USER', content: message, source: null }]);
    try {
      const r = await api<ChatResponse>('/ai/chat', { method: 'POST', body: { conversationId: conversationId ?? undefined, message } });
      setConversationId(r.conversationId);
      setMessages((m) => [...m, { id: `a-${Date.now()}`, role: 'ASSISTANT', content: r.reply.content, source: r.reply.source, actions: r.reply.actions, note: r.providerFallback ? providerNote(r.providerError) : undefined }]);
      convs.reload();
    } catch (e) { setError(errorText(e, 'The assistant could not answer.')); setText(message); setMessages((m) => m.slice(0, -1)); } // the question is put back so nothing typed is lost
    finally { setSending(false); inputRef.current?.focus(); }
  };
  useEffect(() => { // a question passed in the address (from the dashboard shortcuts) is asked once
    const q = sp.get('q'); if (q && !startedWith.current) { startedWith.current = true; setSp({}, { replace: true }); void send(q.slice(0, MAX)); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(text); };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(text); } };
  const st = status.data;

  return (
    <SubPage title="Career assistant" subtitle="Ask about skills, roles, courses, jobs, your portfolio, resumes and interviews." back="/student" backLabel="Back to dashboard"
      actions={<Link to="/student/recommendations" className="btn btn-ghost"><Sparkles size={16} />Skill recommendations</Link>}>
      {st && <p role="status" className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-sm text-[var(--muted)]"><Info size={16} className="mt-0.5 shrink-0 text-brand-bright" /><span><b className="text-white">{st.mode === 'provider' ? 'AI-powered' : 'Built-in guidance'}.</b> {st.note}{st.temporarilyUnavailable ? ' The AI provider is paused for a short while after repeated failures, so you will get built-in guidance until it recovers.' : ''}</span></p>}
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside aria-label="Your chats" className="space-y-3">
          <button onClick={fresh} className="btn btn-primary w-full justify-center"><MessageSquarePlus size={16} />New chat</button>
          <ul className="max-h-60 space-y-1.5 overflow-y-auto lg:max-h-[28rem]">{convs.data?.conversations.map((c) => (
            <li key={c.id} className={`group flex items-center gap-1 rounded-xl ${c.id === conversationId ? 'bg-brand/20' : 'hover:bg-white/5'}`}>
              <button onClick={() => void open(c.id)} aria-current={c.id === conversationId} className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm">{c.title}</button>
              <button onClick={() => void remove(c)} aria-label={`Delete chat ${c.title}`} className="mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-red-500/20 hover:text-red-300"><Trash2 size={14} /></button>
            </li>))}</ul>
          {convs.data?.conversations.length === 0 && <p className="text-xs text-[var(--muted)]">Your chats will appear here.</p>}
        </aside>
        <section className="card flex min-h-[28rem] flex-col p-0" aria-label="Conversation">
          <div className="flex-1 overflow-y-auto p-5" aria-live="polite">
            {messages.length === 0 ? (
              <div className="grid h-full place-items-center text-center"><div className="max-w-md"><Bot className="mx-auto mb-3 text-brand-bright" size={34} /><h2 className="font-display text-xl font-semibold">How can I help?</h2><p className="mt-2 text-sm text-[var(--muted)]">Try one of these, or type your own question.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">{SUGGESTED_PROMPTS.map((p) => <button key={p} onClick={() => void send(p)} disabled={sending} className="rounded-full border border-white/15 px-4 py-2 text-sm hover:border-brand-bright/60 disabled:opacity-50">{p}</button>)}</div></div></div>
            ) : <ol className="space-y-5">{messages.map((m) => <Bubble key={m.id} m={m} />)}{sending && <li className="text-sm text-[var(--muted)]" role="status">Thinking…</li>}</ol>}
            <div ref={endRef} />
          </div>
          {error && <div className="px-5 pb-3"><ErrorBox>{error}</ErrorBox></div>}
          <form onSubmit={onSubmit} className="flex items-end gap-3 border-t border-white/10 p-4">
            <div className="flex-1"><label htmlFor="chat" className="sr-only">Your question</label>
              <textarea id="chat" ref={inputRef} rows={2} maxLength={MAX} className="input resize-none" placeholder="Ask a question… (Enter to send, Shift+Enter for a new line)" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
              <p className="mt-1 text-right text-[11px] text-[var(--muted)]">{text.length}/{MAX}</p></div>
            <button type="submit" disabled={sending || !text.trim()} className="btn btn-primary mb-6 !px-4 disabled:opacity-50" aria-label="Send message"><Send size={16} /></button>
          </form>
        </section>
      </div>
      <p className="text-xs text-[var(--muted)]">The assistant gives guidance, not guarantees. It does not give medical, legal or financial advice.</p>
    </SubPage>
  );
}
