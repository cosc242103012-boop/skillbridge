// Built-in career guidance used when no AI provider is configured (or the provider fails). It is NOT an AI model:
// it recognises what the student is asking about and answers from their real SkillBridge data and the knowledge base.
import { type KbIndex } from './careerKnowledge';
import { type RecOutput } from './recommend';

export interface AssistantContext {
  firstName: string;
  skills: { name: string; level: number; source: string }[];
  courses: { slug: string; title: string; progressPercent: number; status: string }[];
  courseTitles: Record<string, string>;
  certificates: number;
  portfolio: { slug: string; isPublic: boolean; projectCount: number; percent: number; missing: string[] } | null;
  applications: number;
  topListings: { id: string; title: string; company: string; type: string; matchPercent: number | null; missing: string[] }[];
  recs: RecOutput;
}
export interface AssistantAction { label: string; href: string }
export interface Reply { text: string; actions: AssistantAction[]; intent: string }
const LEVEL = ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'];
const list = (items: string[]) => items.map((i) => `• ${i}`).join('\n');
const A = (label: string, href: string): AssistantAction => ({ label, href });

export const CRISIS_RE = /\b(suicid\w*|kill myself|end my life|want to die|self[- ]?harm\w*|hurt myself|no reason to live)\b/i;
export function crisisReply(): Reply {
  return { intent: 'crisis', actions: [], text: "I'm really sorry you are going through this. I'm a career guide inside a learning platform, and I can't give you the help a person can. Please reach out right now to someone you trust, or contact your local emergency number or a crisis line in your country. You deserve support, and you do not have to carry this alone. When you feel ready, I'm happy to help with your learning and career plans." };
}

const MENU = list(['What should I learn next?', 'How do I become a frontend developer? (or any role)', 'Which jobs and internships fit me?', 'How can I improve my portfolio?', 'Resume and interview tips', 'How is my progress?']);
const has = (n: string, re: RegExp) => re.test(n);

export function localReply(ix: KbIndex, ctx: AssistantContext, message: string): Reply {
  const n = message.toLowerCase();
  if (CRISIS_RE.test(n)) return crisisReply();
  const role = ix.roleIn(message); const skills = ix.skillsIn(message);
  const have = new Set(ctx.skills.map((s) => ix.canon(s.name).toLowerCase()));
  const title = (slug: string) => ctx.courseTitles[slug] ?? slug;

  // 1. greetings and help
  if (message.trim().length < 4 || has(n, /^(hi|hello|hey|salam|assalam|help|menu)\b/) || has(n, /what can you (do|help)/)) {
    return { intent: 'help', actions: [A('Skill recommendations', '/student/recommendations')], text: `Hi ${ctx.firstName}! I'm the SkillBridge career guide. I answer from your own skills, courses and portfolio, plus our list of roles. You can ask me:\n${MENU}` };
  }
  // 2. interview and resume (before role, because "interview for a frontend developer" mentions a role)
  if (has(n, /\b(interview|interviews)\b/)) {
    const tips = role ? role.interview : ix.kb.tips.interview;
    return { intent: 'interview', actions: [A('Browse jobs', '/jobs')], text: `${role ? `Interview preparation for a ${role.title}:` : 'Interview preparation:'}\n${list(tips)}${role ? `\n\nAlso practise explaining: ${role.core.join(', ')}.` : ''}` };
  }
  if (has(n, /\b(resume|cv|curriculum vitae)\b/)) {
    return { intent: 'resume', actions: [A('Open my portfolio builder', '/student/portfolio')], text: `Resume tips:\n${list(ix.kb.tips.resume)}${ctx.certificates > 0 ? `\n\nYou have ${ctx.certificates} verified ${ctx.certificates === 1 ? 'certificate' : 'certificates'} on SkillBridge. List them with their verification links.` : ''}` };
  }
  // 3. role / career path
  if (role || has(n, /\b(career|become|path|roadmap|which role|what job)\b/)) {
    if (role) {
      const core = role.core.map((c) => { const k = ix.canon(c); return `${have.has(k.toLowerCase()) ? '✓' : '○'} ${k}`; });
      const missing = role.core.map((c) => ix.canon(c)).filter((c) => !have.has(c.toLowerCase()));
      const courses = role.courses.map((c) => `${title(c)}`);
      return {
        intent: 'role', actions: [A(`Recommendations for ${role.title}`, `/student/recommendations?role=${role.key}`), A('Browse courses', '/courses')],
        text: `${role.title}: ${role.summary}\n\nCore skills (✓ you have it, ○ still to learn):\n${list(core)}\n\nGrowth skills: ${role.growth.join(', ')}.\n\n${missing.length === 0 ? 'You already list every core skill. Focus on projects and a strong portfolio.' : `Your next step: ${missing[0]}${missing[1] ? `, then ${missing[1]}` : ''}.`}\nSkillBridge courses for this path: ${courses.join(', ')}.`,
      };
    }
    const fits = ctx.recs.roleFit;
    return { intent: 'career', actions: [A('Skill recommendations', '/student/recommendations')], text: `Based on the skills you list, these roles are the closest fit:\n${list(fits.map((f) => `${f.title}: you have ${f.coverage}% of the core skills${f.missingCore.length ? ` (missing ${f.missingCore.join(', ')})` : ''}`))}\n\nTell me a role you are curious about (for example "how do I become a data analyst?") and I'll show you the path.` };
  }
  // 4. jobs and internships
  if (has(n, /\b(job|jobs|internship|internships|opening|openings|vacanc\w*|hiring|apply)\b/)) {
    const top = ctx.topListings.slice(0, 3);
    if (top.length === 0) return { intent: 'jobs', actions: [A('Browse jobs', '/jobs'), A('Browse internships', '/internships')], text: 'There are no open listings that I can match to you right now. Check back soon, and keep building your skills and portfolio so you are ready.' };
    return { intent: 'jobs', actions: [A('Open jobs', '/jobs'), A('Open internships', '/internships')], text: `Your best matches among open listings:\n${list(top.map((l) => `${l.title} at ${l.company} (${l.type === 'JOB' ? 'job' : 'internship'}): ${l.matchPercent === null ? 'no skills listed' : `${l.matchPercent}% match`}${l.missing.length ? `, missing ${l.missing.slice(0, 2).join(', ')}` : ''}`))}\n\nOpen a listing to apply. ${ix.kb.tips.applications[0]}` };
  }
  // 5. portfolio and projects
  if (has(n, /\b(portfolio|project|projects|showcase)\b/)) {
    const p = ctx.portfolio;
    const body = !p ? 'You have not started a portfolio yet. It takes a few minutes: add a short about section, one project and your skills, then publish.' : `Your portfolio is ${p.percent}% complete and ${p.isPublic ? 'published' : 'still private'}, with ${p.projectCount} ${p.projectCount === 1 ? 'project' : 'projects'}.${p.missing.length ? `\nNext: ${p.missing[0]}.` : ''}`;
    return { intent: 'portfolio', actions: [A('Open portfolio builder', '/student/portfolio')], text: `${body}\n\nTips:\n${list(ix.kb.tips.portfolio)}` };
  }
  // 6. courses
  if (has(n, /\b(course|courses|study|class|classes|lesson|lessons|tutorial)\b/) || (skills.length > 0 && has(n, /\b(learn|learning|start|begin)\b/))) {
    if (skills.length > 0) {
      const lines = skills.map((s) => { const info = ix.skill(s); const cs = (info?.courses ?? []).filter((c) => c in ctx.courseTitles); return `${s}: ${cs.length ? cs.map(title).join(', ') : `no SkillBridge course yet. ${info?.practice ?? 'Practise it in a project.'}`}`; });
      return { intent: 'courses', actions: [A('Browse courses', '/courses')], text: `Here is where to learn that on SkillBridge:\n${list(lines)}` };
    }
    const active = ctx.courses.filter((c) => c.status !== 'COMPLETED');
    const next = ctx.recs.recommendations.find((r) => r.courses.length > 0);
    return { intent: 'courses', actions: [A('My courses', '/student'), A('Browse courses', '/courses')], text: `${active.length ? `You are studying:\n${list(active.map((c) => `${c.title}: ${c.progressPercent}% done`))}` : 'You are not enrolled in a course right now.'}${next ? `\n\nA good next course for you: ${title(next.courses[0])}, which teaches ${next.skill}.` : ''}` };
  }
  // 7. progress
  if (has(n, /\b(progress|doing|certificate|certificates|achievement|how am i)\b/)) {
    const done = ctx.courses.filter((c) => c.status === 'COMPLETED').length;
    return { intent: 'progress', actions: [A('Dashboard', '/student')], text: `Here is where you stand, ${ctx.firstName}:\n${list([`${ctx.skills.length} ${ctx.skills.length === 1 ? 'skill' : 'skills'} listed (${ctx.skills.filter((s) => s.source === 'assessment').length} confirmed by assessments)`, `${ctx.courses.length} ${ctx.courses.length === 1 ? 'course' : 'courses'} started, ${done} completed`, `${ctx.certificates} ${ctx.certificates === 1 ? 'certificate' : 'certificates'}`, `${ctx.portfolio ? `portfolio ${ctx.portfolio.percent}% complete` : 'no portfolio yet'}`, `${ctx.applications} ${ctx.applications === 1 ? 'application' : 'applications'} sent`])}` };
  }
  // 8. what to learn next (also the catch-all for skill questions)
  if (has(n, /\b(learn|next|skill|skills|recommend\w*|improve|gap|should i)\b/) || skills.length > 0) {
    const top = ctx.recs.recommendations.slice(0, 4);
    if (top.length === 0) return { intent: 'skills', actions: [A('Skill recommendations', '/student/recommendations')], text: `You already cover the skills I can suggest from current listings. Keep strengthening them with projects${ctx.recs.strengthen.length ? ` (especially ${ctx.recs.strengthen[0].skill})` : ''}.` };
    return { intent: 'skills', actions: [A('See all recommendations', '/student/recommendations')], text: `Skills I would learn next, in order:\n${top.map((r, i) => `${i + 1}. ${r.skill}: ${r.reasons[0]}${r.courses[0] ? ` → course: ${ctx.courseTitles[r.courses[0]] ?? r.courses[0]}` : r.practice ? ` → ${r.practice}` : ''}`).join('\n')}\n\n${ctx.recs.notes[0] ?? 'These come from open listings, your current skills and the role closest to you.'}` };
  }
  return { intent: 'unknown', actions: [A('Skill recommendations', '/student/recommendations')], text: `I did not quite catch that. I can help with careers, skills, courses, jobs, your portfolio, resumes and interviews. For example:\n${MENU}\n\nI work from your SkillBridge data and a fixed knowledge base, so for anything else a mentor or a search engine will serve you better.` };
}
