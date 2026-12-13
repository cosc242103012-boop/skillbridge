import { ReactNode, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import Logo from '../Logo';
import NotificationBell from '../NotificationBell';
import { useAuth } from '../../context/AuthContext';
import { ease } from '../../lib/motion';

export interface NavItem { id: string; label: string; icon: LucideIcon }

function Sidebar({ items, active, onPick }: { items: NavItem[]; active: string; onPick: (id: string) => void }) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Dashboard sections">
      {items.map((it) => {
        const Icon = it.icon; const on = active === it.id;
        return (
          <button key={it.id} onClick={() => onPick(it.id)} className={`relative flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition-colors ${on ? 'text-white' : 'text-[var(--muted)] hover:text-white'}`}>
            {on && <motion.span layoutId="side-pill" className="absolute inset-0 rounded-xl border border-brand-bright/40 bg-brand/15" transition={{ duration: 0.4, ease }} />}
            <Icon size={18} className="relative" /><span className="relative">{it.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default function DashboardLayout({ title, items, children }: { title: string; items: NavItem[]; children: ReactNode }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [active, setActive] = useState(items[0].id);
  const [drawer, setDrawer] = useState(false);
  const { hash } = useLocation();
  // Links such as /employer#verification (from notifications) open the dashboard at that section.
  useEffect(() => {
    const id = decodeURIComponent(hash.replace(/^#/, '')); if (!id) return;
    const t = setTimeout(() => { const el = document.getElementById(id); if (el) { setActive(id); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 150); // after the panels have rendered
    return () => clearTimeout(t);
  }, [hash]);
  const pick = (id: string) => { setActive(id); setDrawer(false); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const out = async () => { await logout(); nav('/', { replace: true }); };

  return (
    <div className="relative min-h-screen lg:pl-72">
      <div className="aurora opacity-60" />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-white/10 bg-navy-900/70 p-5 backdrop-blur-xl lg:flex">
        <Logo /><div className="mt-8 flex-1"><Sidebar items={items} active={active} onPick={pick} /></div>
        <Link to="/" className="mb-2 px-4 text-sm text-[var(--muted)] hover:text-white">Back to website</Link>
      </aside>
      <AnimatePresence>
        {drawer && (<>
          <motion.div className="fixed inset-0 z-40 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
          <motion.aside className="fixed inset-y-0 left-0 z-50 w-72 bg-navy-900 p-5 lg:hidden" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ duration: 0.45, ease }}>
            <div className="flex items-center justify-between"><Logo /><button aria-label="Close menu" onClick={() => setDrawer(false)}><X size={22} /></button></div>
            <div className="mt-8"><Sidebar items={items} active={active} onPick={pick} /></div>
          </motion.aside></>)}
      </AnimatePresence>
      <div className="relative">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-white/10 bg-navy-950/80 px-5 backdrop-blur-xl md:px-8">
          <div className="flex items-center gap-3"><button className="grid h-10 w-10 place-items-center rounded-full border border-white/15 lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu size={20} /></button><h1 className="font-display text-lg font-semibold md:text-xl">{title}</h1></div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="hidden text-right text-sm sm:block"><b className="block leading-tight">{user?.fullName}</b><span className="text-xs text-[var(--muted)]">{user?.role.toLowerCase()}</span></div>
            <button onClick={out} aria-label="Log out" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 hover:border-red-400/60"><LogOut size={18} /></button>
          </div>
        </header>
        <main className="space-y-8 px-5 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}
