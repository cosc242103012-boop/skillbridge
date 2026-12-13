import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Bell } from 'lucide-react';
import { api } from '../lib/api';
import { ease } from '../lib/motion';

interface Notif { id: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string }

// One bell for the public navbar and the dashboards. Shows the unread count, refreshes every minute while the tab is visible,
// closes on Escape or an outside click, and each item can open the page it is about.
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const load = useCallback(() => api<{ notifications: Notif[]; unread: number }>('/notifications').then((r) => { setItems(r.notifications); setUnread(r.unread); }).catch(() => undefined), []);
  useEffect(() => {
    void load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 60_000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  const readAll = async () => { await api('/notifications/read-all', { method: 'POST' }).catch(() => undefined); void load(); };
  const readOne = async (n: Notif) => { setOpen(false); if (!n.readAt) { await api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => undefined); void load(); } };
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(!open)} aria-label={`Notifications, ${unread} unread`} aria-expanded={open} aria-haspopup="true" className="relative grid h-10 w-10 place-items-center rounded-full border border-white/15 hover:border-brand-bright/60">
        <Bell size={18} />{unread > 0 && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold">{unread > 9 ? '9+' : unread}</motion.span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease }} className="glass absolute right-0 top-12 z-40 w-[min(20rem,calc(100vw-2rem))] p-3">
            <div className="mb-2 flex items-center justify-between px-2"><b className="text-sm">Notifications</b>{unread > 0 && <button onClick={readAll} className="text-xs text-brand-bright">Mark all read</button>}</div>
            <ul className="max-h-72 space-y-1 overflow-auto">
              {items.length === 0 && <li className="px-2 py-4 text-sm text-[var(--muted)]">You're all caught up.</li>}
              {items.map((n) => {
                const body = <><b className="block">{n.title}</b><span className="text-[var(--muted)]">{n.body}</span></>;
                const cls = `block rounded-xl px-3 py-2 text-sm ${n.readAt ? 'opacity-60' : 'bg-white/5'}`;
                return <li key={n.id}>{n.link && n.link.startsWith('/') ? <Link to={n.link} onClick={() => void readOne(n)} className={`${cls} hover:bg-white/10`}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
