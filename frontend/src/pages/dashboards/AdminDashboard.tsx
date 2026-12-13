import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, BarChart3, BookOpen, Bot, Briefcase, Building2, ClipboardCheck, GraduationCap, LayoutDashboard, Mail, Settings, Shield, Users } from 'lucide-react';
import DashboardLayout, { type NavItem } from '../../components/dashboard/DashboardLayout';
import AdminCourses from '../admin/AdminCourses';
import AdminCertificates from '../admin/AdminCertificates';
import AdminModeration from '../admin/AdminModeration';
import AdminEmployers from '../admin/AdminEmployers';
import AdminAssessments from '../admin/AdminAssessments';
import AdminAi from '../admin/AdminAi';
import AdminSettings from '../admin/AdminSettings';
import AdminReports from '../admin/AdminReports';
import AdminMessages from '../admin/AdminMessages';
import { CreateUser, LinkBox, RowActions, type LinkResult } from '../admin/AdminUserTools';
import { Badge, container, EmptyState, item, Panel, StatCard } from '../../components/dashboard/parts';
import { Skeleton } from '../../components/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';

interface Stats { users: { total: number; byRole: Record<string, number>; active: number; suspended: number; newLast7Days: number }; courses: number; opportunities: number; enrollments: number; certificates: number; applications: number }
interface Row { id: string; email: string; fullName: string; role: 'STUDENT' | 'EMPLOYER' | 'ADMIN'; status: 'ACTIVE' | 'SUSPENDED' | 'PENDING'; createdAt: string; mustVerifyEmail?: boolean; emailVerifiedAt?: string | null }
interface UsersRes { users: Row[]; total: number; page: number; pageSize: number }
const nav: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard }, { id: 'users', label: 'User management', icon: Users }, { id: 'content', label: 'Courses & lessons', icon: BookOpen },
  { id: 'employers', label: 'Employers', icon: Building2 }, { id: 'jobs', label: 'Jobs & internships', icon: Briefcase }, { id: 'assessments', label: 'Skill assessments', icon: ClipboardCheck }, { id: 'ai', label: 'AI assistant', icon: Bot }, { id: 'certs', label: 'Certificates', icon: Award }, { id: 'reports', label: 'Reports & analytics', icon: BarChart3 }, { id: 'messages', label: 'Contact messages', icon: Mail }, { id: 'settings', label: 'Settings & roles', icon: Settings },
];

function Users_() {
  const { user: me } = useAuth();
  const [q, setQ] = useState(''); const [role, setRole] = useState(''); const [page, setPage] = useState(1);
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const t = setTimeout(() => { setDebounced(q); setPage(1); }, 350); return () => clearTimeout(t); }, [q]);
  const { data, loading, error, reload } = useFetch<UsersRes>(`/admin/users?page=${page}${role ? `&role=${role}` : ''}${debounced ? `&q=${encodeURIComponent(debounced)}` : ''}`);
  const [err, setErr] = useState('');
  const [link, setLink] = useState<LinkResult | null>(null);
  const toggle = async (u: Row) => {
    setErr('');
    try { await api(`/admin/users/${u.id}/status`, { method: 'PATCH', body: { status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' } }); await reload(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not update.'); }
  };
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <>
      {link && <LinkBox r={link} onClose={() => setLink(null)} />}
      <div className="mb-4 flex flex-wrap items-start gap-3">
        <input className="input !w-64" placeholder="Search name or email" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-44" aria-label="Filter by role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}><option value="">All roles</option><option value="STUDENT">Students</option><option value="EMPLOYER">Employers</option><option value="ADMIN">Admins</option></select>
      <span className="ml-auto"><CreateUser onCreated={(r) => { setLink(r); void reload(); }} /></span>
      </div>
      {(error || err) && <p role="alert" className="mb-3 text-sm text-red-300">{error || err}</p>}
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-white/5 text-[var(--muted)]"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
          <tbody>
            {loading && [0, 1, 2].map((i) => <tr key={i}><td colSpan={4} className="p-3"><Skeleton className="h-8" /></td></tr>)}
            {!loading && data?.users.map((u) => (
              <motion.tr key={u.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-t border-white/10">
                <td className="px-4 py-3"><b className="block">{u.fullName}</b><span className="text-[var(--muted)]">{u.email}</span></td>
                <td className="px-4 py-3"><Badge>{u.role.toLowerCase()}</Badge></td>
                <td className="px-4 py-3"><Badge tone={u.status === 'ACTIVE' ? 'green' : 'red'}>{u.status.toLowerCase()}</Badge>{u.mustVerifyEmail && !u.emailVerifiedAt && <span className="ml-1"><Badge tone="amber">unverified email</Badge></span>}</td>
                <td className="px-4 py-3 text-right">{u.id === me?.id ? <span className="text-xs text-[var(--muted)]">You</span> : <div className="flex flex-col items-end gap-2"><button onClick={() => toggle(u)} className="rounded-full border border-white/20 px-3 py-1 text-xs hover:bg-white/10">{u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}</button><RowActions u={u} onChanged={() => void reload()} onLink={setLink} /></div>}</td>
              </motion.tr>))}
          </tbody>
        </table>
      </div>
      {!loading && data?.users.length === 0 && <div className="mt-4"><EmptyState text="No users match these filters." /></div>}
      <div className="mt-4 flex items-center justify-between text-sm text-[var(--muted)]"><span>{data?.total ?? 0} users</span>
        <span className="flex items-center gap-3"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button>Page {page} of {pages}<button disabled={page >= pages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button></span></div>
    </>
  );
}

export default function AdminDashboard() {
  const { data, loading, error } = useFetch<Stats>('/admin/stats');
  const chart = data ? [{ name: 'Students', value: data.users.byRole.STUDENT }, { name: 'Employers', value: data.users.byRole.EMPLOYER }, { name: 'Admins', value: data.users.byRole.ADMIN }] : [];
  return (
    <DashboardLayout title="Admin dashboard" items={nav}>
      {loading && <div className="space-y-4"><Skeleton className="h-32" /><div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div></div>}
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-red-300">{error}</p>}
      {data && (
        <motion.div variants={container} initial="hidden" animate="show" className="space-y-8">
          <motion.section id="overview" variants={item} className="glass relative scroll-mt-28 overflow-hidden p-8"><div className="aurora opacity-50" /><div className="relative"><h2 className="text-3xl font-bold md:text-4xl">Platform overview</h2><p className="mt-2 text-[var(--muted)]">{data.users.newLast7Days} new users in the last 7 days.</p></div></motion.section>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total users" value={data.users.total} icon={Users} /><StatCard label="Students" value={data.users.byRole.STUDENT} icon={GraduationCap} />
            <StatCard label="Employers" value={data.users.byRole.EMPLOYER} icon={Building2} /><StatCard label="Suspended" value={data.users.suspended} icon={Shield} />
            <StatCard label="Courses" value={data.courses} icon={BookOpen} /><StatCard label="Listings" value={data.opportunities} icon={Briefcase} />
            <StatCard label="Enrollments" value={data.enrollments} icon={GraduationCap} /><StatCard label="Certificates" value={data.certificates} icon={Award} />
          </div>
          <Panel title="Users by role">
            <div className="h-64" role="img" aria-label="Bar chart of users by role"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.08)" /><XAxis dataKey="name" stroke="#aab4cc" /><YAxis allowDecimals={false} stroke="#aab4cc" /><Tooltip contentStyle={{ background: '#09183E', border: '1px solid rgba(255,255,255,.15)', borderRadius: 12 }} /><Bar dataKey="value" fill="#5796FF" radius={[8, 8, 0, 0]} animationDuration={1200} /></BarChart></ResponsiveContainer></div>
          </Panel>
          <Panel id="users" title="User management"><Users_ /></Panel>
          <Panel id="employers" title="Employer verification & management"><AdminEmployers /></Panel>
          <Panel id="jobs" title="Job & internship moderation"><AdminModeration /></Panel>
          <Panel id="assessments" title="Skill assessments"><AdminAssessments /></Panel>
          <Panel id="ai" title="AI assistant: provider and usage"><AdminAi /></Panel>
          <div className="grid gap-8 lg:grid-cols-2">
            <Panel id="content" title="Courses & lessons"><AdminCourses /></Panel>
            <Panel id="certs" title="Certificates"><AdminCertificates /></Panel>
          </div>
          <Panel id="reports" title="Reports & analytics"><AdminReports /></Panel>
          <Panel id="messages" title="Contact messages"><AdminMessages /></Panel>
          <Panel id="settings" title="Settings & roles"><AdminSettings /></Panel>
        </motion.div>
      )}
    </DashboardLayout>
  );
}
