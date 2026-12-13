import { FormEvent, RefObject, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import { ChevronDown, LayoutDashboard, LogOut, Menu, Search, X } from 'lucide-react';
import Logo from './Logo';
import Button from './Button';
import NotificationBell from './NotificationBell';
import { ease } from '../lib/motion';
import { dashboardPath, useAuth, type AuthUser } from '../context/AuthContext';
import { useSiteSettings } from '../lib/useShared';

interface Sub { to: string; label: string; text: string }
interface Item { to: string; label: string; menu?: (user: AuthUser | null) => Sub[] }

// What the second link under Jobs/Internships means depends on who is looking.
const applyOrPost = (user: AuthUser | null, kind: 'job' | 'internship'): Sub =>
  user?.role === 'EMPLOYER' ? { to: '/employer/listings/new', label: `Post a ${kind}`, text: 'Reach students on SkillBridge' }
    : user?.role === 'STUDENT' ? { to: '/student/applications', label: 'My applications', text: 'Track every application' }
      : { to: '/register', label: 'Create an account', text: `Sign up to apply for a ${kind}` };

const links: Item[] = [
  { to: '/', label: 'Home' },
  { to: '/courses', label: 'Courses', menu: () => [
    { to: '/courses', label: 'All courses', text: 'Browse every learning path' },
    { to: '/assessments', label: 'Skill assessments', text: 'Test and improve your skills' },
    { to: '/verify', label: 'Verify a certificate', text: 'Check any certificate ID' }] },
  { to: '/jobs', label: 'Jobs', menu: (u) => [{ to: '/jobs', label: 'Browse jobs', text: 'Open roles from verified employers' }, applyOrPost(u, 'job')] },
  { to: '/internships', label: 'Internships', menu: (u) => [{ to: '/internships', label: 'Browse internships', text: 'Start your career with real experience' }, applyOrPost(u, 'internship')] },
  { to: '/projects', label: 'Projects', menu: () => [
    { to: '/projects', label: 'Student showcase', text: 'Real projects from student portfolios' },
    { to: '/student/portfolio', label: 'Build your portfolio', text: 'Publish your own work' }] },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]?.toUpperCase() ?? '').join('') || '?';

function useDismiss(open: boolean, close: () => void, box: RefObject<HTMLElement>) {
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open, close, box]);
}

// Label = normal link; chevron = separate button, so keyboard and screen-reader users can both navigate and open the menu.
// Opens on hover or chevron click/Enter; closes on Escape, outside click or navigation.
function NavItem({ item, active, user }: { item: Item; active: boolean; user: AuthUser | null }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useDismiss(open, () => setOpen(false), box);
  const subs = item.menu?.(user) ?? [];
  const id = `menu-${item.label.toLowerCase()}`;
  return (
    <div ref={box} className="relative flex items-center" onMouseEnter={() => subs.length && setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <NavLink to={item.to} className={`relative py-2 pl-3 text-sm font-medium transition-colors ${subs.length ? 'pr-0.5' : 'pr-3'} ${active ? 'text-white' : 'text-[var(--muted)] hover:text-white'}`}>
        {item.label}
        {active && <motion.span layoutId="nav-underline" className={`absolute bottom-0 left-3 h-0.5 rounded bg-brand-bright ${subs.length ? 'right-5' : 'right-3'}`} transition={{ duration: 0.4, ease }} />}
      </NavLink>
      {subs.length > 0 && (
        <>
          <button type="button" aria-label={`${open ? 'Hide' : 'Show'} ${item.label} menu`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={`grid h-8 w-6 place-items-center rounded-md ${active ? 'text-white' : 'text-[var(--muted)] hover:text-white'}`}>
            <ChevronDown size={14} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
          </button>
          <AnimatePresence>
            {open && (
              <motion.ul id={id} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2, ease }} className="glass absolute left-0 top-full z-40 w-72 space-y-0.5 p-2">
                {subs.map((s) => (
                  <li key={s.to}><Link to={s.to} className="block rounded-xl px-3 py-2.5 hover:bg-white/10 focus-visible:bg-white/10"><b className="block text-sm">{s.label}</b><span className="text-xs text-[var(--muted)]">{s.text}</span></Link></li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}

function AvatarMenu({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), box);
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(!open)} aria-label={`Account menu for ${user.fullName}`} aria-expanded={open} aria-haspopup="true" className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-brand to-brand-purple text-sm font-bold ring-2 ring-white/10 hover:ring-brand-bright/60">{initials(user.fullName)}</button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease }} className="glass absolute right-0 top-12 z-40 w-64 p-2">
            <div className="px-3 py-2"><b className="block truncate text-sm">{user.fullName}</b><span className="block truncate text-xs text-[var(--muted)]">{user.email}</span><span className="mt-1 inline-block rounded-full bg-brand/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-bright">{user.role.toLowerCase()}</span></div>
            <Link to={dashboardPath(user.role)} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm hover:bg-white/10"><LayoutDashboard size={16} />Dashboard</Link>
            <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/10"><LogOut size={16} />Log out</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Optional site-wide message an administrator sets under Settings. Dismissing it lasts for the browser session.
function Announcement() {
  const { data } = useSiteSettings();
  const text = data?.announcement ?? '';
  const read = () => { try { return text !== '' && sessionStorage.getItem('sb-announce') === text; } catch { return false; } };
  const [gone, setGone] = useState(false);
  useEffect(() => setGone(read()), [text]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!text || gone) return null;
  const close = () => { setGone(true); try { sessionStorage.setItem('sb-announce', text); } catch { /* storage blocked */ } };
  return (
    <div role="status" className="relative bg-gradient-to-r from-brand to-brand-purple px-10 py-1.5 text-center text-sm font-medium">
      {text}
      <button onClick={close} aria-label="Dismiss announcement" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 hover:bg-white/20"><X size={14} /></button>
    </div>
  );
}

// Hides on scroll down, returns on scroll up; gains a frosted background after the first scroll.
export default function Navbar() {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const { pathname } = useLocation();
  const { user, logout } = useAuth();

  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setSolid(y > 24);
    setHidden(y > 160 && y > prev && !open);
  });
  useEffect(() => setOpen(false), [pathname]);

  const search = (e: FormEvent) => { e.preventDefault(); nav(`/courses${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`); setOpen(false); };
  const out = () => void logout();

  return (
    <motion.header animate={{ y: hidden ? '-110%' : 0 }} transition={{ duration: 0.45, ease }}
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${solid || open ? 'border-b border-white/10 bg-navy-950/80 backdrop-blur-xl' : 'bg-transparent'}`}>
      <Announcement />
      <div className="container-x flex h-[72px] items-center justify-between gap-6">
        <Logo />
        <nav className="hidden items-center lg:flex" aria-label="Main">
          {links.map((item) => <NavItem key={item.to} item={item} user={user} active={item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)} />)}
        </nav>
        <div className="flex items-center gap-3">
          <form onSubmit={search} className="relative hidden xl:block" role="search">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search courses" placeholder="Search courses…" className="input !w-60 !rounded-full !py-2 !pl-10 text-sm" />
          </form>
          {user
            ? <div className="flex items-center gap-3"><NotificationBell /><AvatarMenu user={user} onLogout={out} /></div>
            : <div className="hidden items-center gap-2 sm:flex"><Button to="/login" variant="ghost">Log in</Button><Button to="/register">Sign up</Button></div>}
          <button className="grid h-10 w-10 place-items-center rounded-full border border-white/15 lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease }} className="max-h-[calc(100vh-72px)] overflow-y-auto lg:hidden">
            <div className="container-x space-y-1 pb-6">
              <form onSubmit={search}><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search courses" placeholder="Search courses…" className="input mb-3" /></form>
              {links.map((item, i) => (
                <motion.div key={item.to} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i, duration: 0.4, ease }}>
                  <NavLink to={item.to} className="block rounded-xl px-3 py-3 text-lg font-medium hover:bg-white/5">{item.label}</NavLink>
                  {item.menu && <div className="mb-1 ml-3 border-l border-white/10 pl-3">{item.menu(user).slice(1).map((s) => <Link key={s.to} to={s.to} className="block rounded-lg px-3 py-2 text-sm text-[var(--muted)] hover:text-white">{s.label}</Link>)}</div>}
                </motion.div>
              ))}
              <div className="flex gap-3 pt-3">{user ? <><Button to={dashboardPath(user.role)}>Dashboard</Button><Button variant="ghost" onClick={out}>Log out</Button></> : <><Button to="/login" variant="ghost">Log in</Button><Button to="/register">Sign up</Button></>}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
