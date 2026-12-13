import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Award, BookOpen, Bot, Briefcase, Bookmark, ClipboardCheck, FolderKanban, LayoutDashboard, Map, UserRound, Bell, CheckCircle2, FileText } from 'lucide-react';
import DashboardLayout, { type NavItem } from '../../components/dashboard/DashboardLayout';
import DashboardRecommendations from '../../components/student/DashboardRecommendations';
import DiscoverabilityCard from '../../components/student/DiscoverabilityCard';
import { Badge, container, EmptyState, item, Panel, ProgressBar, StatCard } from '../../components/dashboard/parts';
import { Field, TextArea } from '../../components/Field';
import Button from '../../components/Button';
import CourseCard from '../../components/CourseCard';
import { Skeleton } from '../../components/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { api, ApiError } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { Download } from 'lucide-react';
import { SkillMeter } from '../../components/SkillMeter';
import { formatDate } from '../../lib/certificate';
import { paths } from '../../lib/data';

interface Dash {
  portfolio: { slug: string; isPublic: boolean; title: string; projectCount: number; checklist: { percent: number; missing: string[] } } | null;
  recentApplications: { id: string; status: string; statusLabel: string; appliedAt: string; title: string; type: string; opportunityId: string; company: string }[];
  profile: { headline: string | null; bio: string | null; location: string | null; education: string | null; githubUrl: string | null; linkedinUrl: string | null; openToWork: boolean; discoverable: boolean; skills: { name: string; level: number }[] } | null;
  completeness: { percent: number; missing: string[] };
  stats: { enrolled: number; lessonsCompleted: number; certificates: number; savedJobs: number; applications: number };
  courses: { enrollmentId: string; status: string; course: { slug: string; title: string }; lessonsTotal: number; lessonsDone: number; progressPercent: number; complete: boolean;
    stages: { moduleId: string; title: string; total: number; done: number; percent: number; status: 'not-started' | 'in-progress' | 'complete'; quizPassed: boolean | null }[];
    requirements: { lessonsRemaining: number; quizzesRemaining: number; finalProjectPending: boolean } }[];
  assessments: { passed: number; recent: { id: string; title: string; kind: 'skill' | 'stage-quiz' | 'final-exam'; scorePercent: number; passed: boolean; attemptedAt: string }[]; skills: { skill: string; level: number; levelName: string; scorePercent: number | null }[] };
  certificates: { certificateNo: string; courseTitle: string; courseSlug: string; issuedAt: string }[];
  claimableCertificates: { courseId: string; slug: string; title: string }[];
  notifications: { id: string; title: string; body: string; readAt: string | null }[];
}
// What the student still has to do on a course, from the same rules that decide completion.
function nextStep(c: Dash['courses'][number]) {
  if (c.status === 'COMPLETED') return 'Course complete. Your certificate is on the Certificates page.';
  const r = c.requirements, bits: string[] = [];
  if (r.lessonsRemaining) bits.push(`${r.lessonsRemaining} lesson${r.lessonsRemaining === 1 ? '' : 's'}`);
  if (r.quizzesRemaining) bits.push(`${r.quizzesRemaining} quiz or exam pass${r.quizzesRemaining === 1 ? '' : 'es'}`);
  if (r.finalProjectPending) bits.push('the final project');
  return bits.length ? `Still to do: ${bits.join(', ')}.` : 'All requirements are met.';
}
const nav: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard }, { id: 'learning', label: 'My learning', icon: BookOpen }, { id: 'roadmap', label: 'Roadmap progress', icon: Map },
  { id: 'assessments', label: 'Assessments', icon: ClipboardCheck }, { id: 'certificates', label: 'Certificates', icon: Award }, { id: 'jobs', label: 'Jobs & internships', icon: Briefcase },
  { id: 'portfolio', label: 'Portfolio', icon: FolderKanban }, { id: 'profile', label: 'Profile', icon: UserRound }, { id: 'assistant', label: 'AI assistant', icon: Bot }, { id: 'notifications', label: 'Notifications', icon: Bell },
];

function ProfileForm({ initial, onSaved }: { initial: NonNullable<Dash['profile']>; onSaved: () => void }) {
  const [v, setV] = useState({ headline: initial.headline ?? '', location: initial.location ?? '', education: initial.education ?? '', bio: initial.bio ?? '', githubUrl: initial.githubUrl ?? '', linkedinUrl: initial.linkedinUrl ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setMsg(''); setErrors({});
    try { await api('/student/profile', { method: 'PATCH', body: v }); setMsg('Profile saved.'); onSaved(); }
    catch (err) { if (err instanceof ApiError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, m]) => [k, m[0]]))); setMsg(err instanceof ApiError ? err.message : 'Could not save.'); }
  };
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  return (
    <form onSubmit={save} noValidate className="grid gap-4 md:grid-cols-2">
      <Field id="headline" label="Headline" placeholder="e.g. Aspiring full stack developer" value={v.headline} onChange={set('headline')} error={errors.headline} />
      <Field id="location" label="Location" value={v.location} onChange={set('location')} error={errors.location} />
      <Field id="education" label="Education" value={v.education} onChange={set('education')} error={errors.education} />
      <Field id="githubUrl" label="GitHub URL" placeholder="https://github.com/you" value={v.githubUrl} onChange={set('githubUrl')} error={errors.githubUrl} />
      <Field id="linkedinUrl" label="LinkedIn URL" placeholder="https://linkedin.com/in/you" value={v.linkedinUrl} onChange={set('linkedinUrl')} error={errors.linkedinUrl} />
      <div className="md:col-span-2"><TextArea id="bio" label="About you" value={v.bio} onChange={set('bio')} error={errors.bio} /></div>
      <div className="flex items-center gap-4 md:col-span-2"><Button type="submit">Save profile</Button>{msg && <span role="status" className="text-sm text-[var(--muted)]">{msg}</span>}</div>
    </form>
  );
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch<Dash>('/student/dashboard');
  return (
    <DashboardLayout title="Student dashboard" items={nav}>
      {loading && <div className="space-y-4"><Skeleton className="h-40" /><div className="grid gap-4 md:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}</div><Skeleton className="h-64" /></div>}
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-red-300">{error}</p>}
      {data && (
        <motion.div variants={container} initial="hidden" animate="show" className="space-y-8">
          <motion.section id="overview" variants={item} className="glass relative scroll-mt-28 overflow-hidden p-8">
            <div className="aurora opacity-50" />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div><p className="text-sm text-brand-bright">Welcome back</p><h2 className="mt-1 text-3xl font-bold md:text-4xl">Hi {user?.fullName.split(' ')[0]}, ready to learn?</h2>
                <p className="mt-2 max-w-lg text-[var(--muted)]">{data.courses.length ? 'Pick up where you left off below.' : 'Choose a learning path to start your first roadmap.'}</p></div>
              <Button to="/courses" arrow>Browse learning paths</Button>
            </div>
          </motion.section>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Enrolled courses" value={data.stats.enrolled} icon={BookOpen} /><StatCard label="Lessons completed" value={data.stats.lessonsCompleted} icon={CheckCircle2} />
            <StatCard label="Certificates" value={data.stats.certificates} icon={Award} /><StatCard label="Saved jobs" value={data.stats.savedJobs} icon={Bookmark} /><StatCard label="Applications" value={data.stats.applications} icon={FileText} />
          </div>

          <Panel id="learning" title="Continue learning">
            {data.courses.length === 0 ? <EmptyState text="You haven't enrolled in a course yet. Pick a path and your progress will show here." to="/courses" cta="Browse courses" /> : (
              <ul className="space-y-4">{data.courses.map((c) => <li key={c.enrollmentId} className="rounded-2xl border border-white/10 p-4"><div className="mb-3 flex items-center justify-between"><b>{c.course.title}</b><Link to={`/learn/${c.course.slug}`} className="text-sm text-brand-bright">Resume</Link></div><ProgressBar percent={c.progressPercent} label={`${c.lessonsDone} of ${c.lessonsTotal} lessons`} /><p className="mt-2 text-xs text-[var(--muted)]">{nextStep(c)}</p></li>)}</ul>)}
          </Panel>

          <div className="grid gap-8 lg:grid-cols-2">
            <Panel id="roadmap" title="Roadmap progress">
              {data.courses.length === 0 ? <EmptyState text="Enroll in a path to see your roadmap stages here." /> : <div className="space-y-5">{data.courses.map((c) => (
                <div key={c.enrollmentId}><div className="mb-2 flex items-center justify-between text-sm"><b>{c.course.title}</b><span className="text-[var(--muted)]">{c.progressPercent}%</span></div>
                  <ul className="flex flex-wrap gap-1.5">{c.stages.map((st, i) => <li key={st.moduleId} title={`${st.title}: ${st.done}/${st.total} lessons${st.quizPassed === null ? '' : st.quizPassed ? ', quiz passed' : ', quiz not passed'}`}
                    className={`rounded-lg px-2.5 py-1 text-xs ${st.status === 'complete' ? 'bg-emerald-500/20 text-emerald-300' : st.status === 'in-progress' ? 'bg-brand/25 text-brand-bright' : 'bg-white/5 text-[var(--muted)]'}`}>{i + 1}. {st.title.length > 18 ? st.title.slice(0, 17) + '…' : st.title}</li>)}</ul></div>))}</div>}
            </Panel>
            <Panel id="assessments" title="Skill assessment results" action={<Link to="/assessments" className="text-sm text-brand-bright">Take an assessment</Link>}>
              {data.assessments.skills.length === 0 && data.assessments.recent.length === 0 ? <EmptyState text="Take a skill assessment to find out your level. Results and history are saved here." to="/assessments" cta="See assessments" /> : (
                <div className="space-y-4">
                  {data.assessments.skills.length > 0 && <ul className="space-y-3">{data.assessments.skills.slice(0, 4).map((k) => <li key={k.skill} className="flex items-center justify-between gap-3 text-sm"><span><b>{k.skill}</b> <span className="text-[var(--muted)]">{k.scorePercent ?? 0}%</span></span><SkillMeter level={k.level} name={k.levelName} compact /></li>)}</ul>}
                  {data.assessments.recent.length > 0 && <ul className="space-y-2 border-t border-white/10 pt-3 text-sm">{data.assessments.recent.slice(0, 4).map((r) => <li key={r.id} className="flex items-center justify-between gap-3"><span className="truncate">{r.title}</span><span className="flex shrink-0 items-center gap-2"><b className={r.passed ? 'text-emerald-400' : 'text-amber-300'}>{r.scorePercent}%</b><span className="text-xs text-[var(--muted)]">{formatDate(r.attemptedAt)}</span></span></li>)}</ul>}
                </div>)}
            </Panel>
          </div>

          <Panel id="recommended" title="Recommended skills for you" action={<Link to="/student/recommendations" className="text-sm text-brand-bright">Full list</Link>}>
            <DashboardRecommendations />
            <h3 className="mb-4 mt-8 font-display text-lg font-semibold">Popular learning paths</h3>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{paths.slice(0, 3).map((p) => <CourseCard key={p.slug} p={p} />)}</div>
          </Panel>

          <div className="grid gap-8 lg:grid-cols-2">
            <Panel id="certificates" title="Certificates" action={<Link to="/certificates" className="text-sm text-brand-bright">View all</Link>}>
              {data.certificates.length === 0 && data.claimableCertificates.length === 0 ? <EmptyState text="Finish all lessons, pass every quiz and the final exam, and submit the final project to earn a certificate with a verifiable ID." to="/courses" cta="Browse courses" /> : (
                <ul className="space-y-3 text-sm">
                  {data.claimableCertificates.map((c) => <li key={c.courseId} className="rounded-xl border border-brand-bright/40 bg-brand/10 p-3">{c.title} is complete. <Link to="/certificates" className="text-brand-bright underline">Get your certificate</Link></li>)}
                  {data.certificates.map((c) => <li key={c.certificateNo} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3"><span className="min-w-0"><b className="block truncate">{c.courseTitle}</b><code className="font-mono text-xs text-[var(--muted)]">{c.certificateNo}</code></span>
                    <a href={`/api/certificates/${c.certificateNo}/pdf`} download className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand" aria-label={`Download certificate for ${c.courseTitle}`}><Download size={16} /></a></li>)}
                </ul>)}
            </Panel>
            <Panel id="jobs" title="Jobs & internships" action={<Link to="/jobs" className="text-sm text-brand-bright">Browse jobs</Link>}>
              <p className="text-sm text-[var(--muted)]">{data.stats.savedJobs} saved · {data.stats.applications} applications</p>
              {data.recentApplications.length === 0 ? <div className="mt-3"><EmptyState text="You have not applied yet. Browse open roles and internships to get started." to="/jobs" cta="Browse jobs" /></div> : (
                <ul className="mt-3 space-y-2 text-sm">{data.recentApplications.map((a) => <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-2.5"><span className="min-w-0"><b className="block truncate">{a.title}</b><span className="text-xs text-[var(--muted)]">{a.company}</span></span><Badge tone={a.status === 'REJECTED' ? 'red' : a.status === 'SUBMITTED' || a.status === 'REVIEWING' ? 'blue' : a.status === 'WITHDRAWN' ? 'amber' : 'green'}>{a.statusLabel}</Badge></li>)}</ul>)}
              <Link to="/student/applications" className="mt-4 inline-block text-sm text-brand-bright">Track applications and saved listings →</Link>
            </Panel>
          </div>
          <Panel id="portfolio" title="Portfolio overview" action={<Link to="/student/portfolio" className="text-sm text-brand-bright">{data.portfolio ? 'Edit portfolio' : 'Start building'}</Link>}>
            {!data.portfolio ? <EmptyState text="Show employers what you can do. Add projects and skills, then publish a page you can share." to="/student/portfolio" cta="Build your portfolio" /> : (
              <div className="grid gap-6 md:grid-cols-[1fr_1.2fr] md:items-center">
                <div><ProgressBar percent={data.portfolio.checklist.percent} label="Portfolio strength" />{data.portfolio.checklist.missing.length > 0 && <p className="mt-3 text-sm text-[var(--muted)]">Next: {data.portfolio.checklist.missing[0]}.</p>}</div>
                <div className="flex flex-wrap items-center gap-3 text-sm"><Badge tone={data.portfolio.isPublic ? 'green' : 'amber'}>{data.portfolio.isPublic ? 'Published' : 'Private'}</Badge><span className="text-[var(--muted)]">{data.portfolio.projectCount} {data.portfolio.projectCount === 1 ? 'project' : 'projects'}</span>
                  <Link to={`/portfolio/${data.portfolio.slug}`} className="text-brand-bright">{data.portfolio.isPublic ? 'View public page' : 'Preview'}</Link></div>
              </div>)}
          </Panel>

          <Panel id="profile" title="Profile overview">
            <div className="mb-6 grid gap-6 md:grid-cols-[1fr_1.2fr]">
              <div><ProgressBar percent={data.completeness.percent} label="Profile completeness" />{data.completeness.missing.length > 0 && <p className="mt-3 text-sm text-[var(--muted)]">Still to add: {data.completeness.missing.join(', ')}.</p>}</div>
              <div className="text-sm text-[var(--muted)]"><b className="block text-white">{data.profile?.headline || 'No headline yet'}</b>{data.profile?.location || 'Location not set'} · {data.profile?.education || 'Education not set'}</div>
            </div>
            {data.profile && <ProfileForm initial={data.profile} onSaved={reload} />}
            {data.profile && <DiscoverabilityCard initial={{ discoverable: data.profile.discoverable, openToWork: data.profile.openToWork }} onSaved={reload} />}
          </Panel>

          <div className="grid gap-8 lg:grid-cols-2">
            <Panel id="assistant" title="AI career assistant" action={<Link to="/student/assistant" className="text-sm text-brand-bright">Open chat</Link>}>
              <p className="text-sm text-[var(--muted)]">Ask about skills, roles, courses, jobs, your portfolio, resumes and interviews. Answers use your own SkillBridge data.</p>
              <div className="mt-4 flex flex-wrap gap-2">{['What should I learn next?', 'Which jobs fit me?', 'Give me interview tips'].map((q) => <Link key={q} to={`/student/assistant?q=${encodeURIComponent(q)}`} className="rounded-full border border-white/15 px-3 py-1.5 text-xs hover:border-brand-bright/60">{q}</Link>)}</div>
            </Panel>
            <Panel id="notifications" title="Notifications">
              {data.notifications.length === 0 ? <EmptyState text="No notifications yet." /> : <ul className="space-y-2">{data.notifications.map((n) => <li key={n.id} className="rounded-xl bg-white/5 px-4 py-3 text-sm"><b>{n.title}</b><p className="text-[var(--muted)]">{n.body}</p></li>)}</ul>}
            </Panel>
          </div>
        </motion.div>
      )}
    </DashboardLayout>
  );
}
