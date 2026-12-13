import { FormEvent, useState } from 'react';
import { motion } from 'motion/react';
import { BadgeCheck, Building2, Briefcase, FileText, LayoutDashboard, ListChecks, Search, ShieldCheck, Star, Users } from 'lucide-react';
import DashboardLayout, { type NavItem } from '../../components/dashboard/DashboardLayout';
import { Badge, container, EmptyState, item, Panel, StatCard } from '../../components/dashboard/parts';
import { Field, TextArea } from '../../components/Field';
import Button from '../../components/Button';
import { Skeleton } from '../../components/Skeleton';
import { api, ApiError } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { Link } from 'react-router-dom';
import EmployerVerification from '../../components/employer/EmployerVerification';

interface Profile { companyName: string; website: string | null; industry: string | null; companySize: string | null; location: string | null; description: string | null; verified: boolean }
interface Dash {
  profile: Profile; stats: { openListings: number; totalListings: number; applications: number; shortlisted: number };
  recentApplications: { id: string; status: string; appliedAt: string; user: { fullName: string }; opportunity: { title: string; type: string } }[];
}
const nav: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard }, { id: 'company', label: 'Company profile', icon: Building2 }, { id: 'verification', label: 'Verification', icon: ShieldCheck }, { id: 'listings', label: 'Job listings', icon: Briefcase },
  { id: 'applicants', label: 'Applicants', icon: Users }, { id: 'candidates', label: 'Candidate search', icon: Search },
];

function CompanyForm({ initial, onSaved }: { initial: Profile; onSaved: () => void }) {
  const [v, setV] = useState({ companyName: initial.companyName, website: initial.website ?? '', industry: initial.industry ?? '', companySize: initial.companySize ?? '', location: initial.location ?? '', description: initial.description ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({}); const [msg, setMsg] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setMsg(''); setErrors({});
    try { const r = await api<{ verificationReset?: boolean }>('/employer/profile', { method: 'PATCH', body: v }); setMsg(r.verificationReset ? 'Saved. Because you changed your company name or website, your verified badge was removed. Request verification again below.' : 'Company profile saved.'); onSaved(); }
    catch (err) { if (err instanceof ApiError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, m]) => [k, m[0]]))); setMsg(err instanceof ApiError ? err.message : 'Could not save.'); }
  };
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  return (
    <form onSubmit={save} noValidate className="grid gap-4 md:grid-cols-2">
      <Field id="companyName" label="Company name" value={v.companyName} onChange={set('companyName')} error={errors.companyName} />
      <Field id="website" label="Website" placeholder="https://example.com" value={v.website} onChange={set('website')} error={errors.website} />
      <Field id="industry" label="Industry" value={v.industry} onChange={set('industry')} error={errors.industry} />
      <Field id="companySize" label="Company size" placeholder="e.g. 11-50" value={v.companySize} onChange={set('companySize')} error={errors.companySize} />
      <Field id="location" label="Location" value={v.location} onChange={set('location')} error={errors.location} />
      <div className="md:col-span-2"><TextArea id="description" label="About the company" value={v.description} onChange={set('description')} error={errors.description} /></div>
      {initial.verified && <p className="flex items-start gap-2 text-sm text-[var(--muted)] md:col-span-2"><BadgeCheck size={16} className="mt-0.5 shrink-0 text-emerald-400" />Your company is verified. Changing the company name or website removes the badge until an admin reviews it again.</p>}
      <div className="flex items-center gap-4 md:col-span-2"><Button type="submit">Save company profile</Button>{msg && <span role="status" className="text-sm text-[var(--muted)]">{msg}</span>}</div>
    </form>
  );
}

export default function EmployerDashboard() {
  const { data, loading, error, reload } = useFetch<Dash>('/employer/dashboard');
  return (
    <DashboardLayout title="Employer dashboard" items={nav}>
      {loading && <div className="space-y-4"><Skeleton className="h-40" /><div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div></div>}
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-red-300">{error}</p>}
      {data && (
        <motion.div variants={container} initial="hidden" animate="show" className="space-y-8">
          <motion.section id="overview" variants={item} className="glass relative scroll-mt-28 overflow-hidden p-8">
            <div className="aurora opacity-50" />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div><div className="flex items-center gap-3"><h2 className="text-3xl font-bold md:text-4xl">{data.profile.companyName}</h2>{data.profile.verified ? <Badge tone="green">Verified</Badge> : <Badge tone="amber">Awaiting verification</Badge>}</div>
                <p className="mt-2 max-w-lg text-[var(--muted)]">Find students by skill, post openings and manage applicants in one place.</p></div>
            </div>
          </motion.section>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Open listings" value={data.stats.openListings} icon={Briefcase} /><StatCard label="Total listings" value={data.stats.totalListings} icon={ListChecks} />
            <StatCard label="Applications" value={data.stats.applications} icon={FileText} /><StatCard label="Shortlisted" value={data.stats.shortlisted} icon={Star} />
          </div>
          <Panel id="company" title="Company profile"><CompanyForm initial={data.profile} onSaved={reload} /></Panel>
          <Panel id="verification" title="Company verification"><EmployerVerification onChanged={reload} /></Panel>
          <div className="grid gap-8 lg:grid-cols-2">
            <Panel id="listings" title="Job & internship listings" action={<Link to="/employer/listings/new" className="text-sm text-brand-bright">New listing</Link>}>
              <p className="text-sm text-[var(--muted)]">{data.stats.openListings} open of {data.stats.totalListings} total. Post openings, close them when filled and review every applicant.</p>
              <Link to="/employer/listings" className="mt-4 inline-block text-sm font-medium text-brand-bright">Manage listings →</Link>
            </Panel>
            <Panel id="candidates" title="Candidate search" action={data.profile.verified ? <Link to="/employer/candidates/saved" className="text-sm text-brand-bright">Saved</Link> : undefined}>
              {data.profile.verified ? (<><p className="text-sm text-[var(--muted)]">Find students who chose to be discoverable. Filter by skill and level, rank them against one of your listings, and invite them to talk. Emails stay private.</p><Link to="/employer/candidates" className="mt-4 inline-block text-sm font-medium text-brand-bright">Search candidates →</Link></>)
                : (<><p className="text-sm text-[var(--muted)]">Candidate search is available to verified employers. Request verification to unlock it.</p><a href="#verification" className="mt-4 inline-block text-sm font-medium text-brand-bright">Request verification →</a></>)}
            </Panel>
          </div>
          <Panel id="applicants" title="Recent applications">
            {data.recentApplications.length === 0 ? <EmptyState text="No applications yet. They will appear here once students apply to your listings." /> : (
              <ul className="space-y-2">{data.recentApplications.map((a) => <li key={a.id} className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 text-sm"><span><b>{a.user.fullName}</b> applied to {a.opportunity.title}</span><Badge>{a.status.toLowerCase()}</Badge></li>)}</ul>)}
            {data.recentApplications.length > 0 && <Link to="/employer/listings" className="mt-4 inline-block text-sm text-brand-bright">Review applicants by listing →</Link>}
          </Panel>
        </motion.div>
      )}
    </DashboardLayout>
  );
}
