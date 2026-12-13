// Parser for the plain-text course authoring format (content/authoring/*.course.md).
// Sections start with a line like ":::lesson Title | 10". Everything in lesson bodies is ordinary Markdown,
// so code and prose need no escaping. The result is validated by courseContentSchema before it is used.
type Obj = Record<string, any>;

interface Section { kind: string; arg: string; lines: number[]; text: string[] }

const trimBlank = (a: string[]) => { let s = 0, e = a.length; while (s < e && !a[s].trim()) s++; while (e > s && !a[e - 1].trim()) e--; return a.slice(s, e); };
const bullets = (a: string[]) => a.filter((l) => /^-\s+/.test(l)).map((l) => l.replace(/^-\s+/, '').trim());

export function parseQuestions(lines: string[], where: string) {
  const qs: Obj[] = []; let q: Obj | null = null, correct = -1;
  const close = () => {
    if (!q) return;
    if (correct < 0) throw new Error(`${where}: question "${q.prompt}" has no correct option (mark it with "* ")`);
    q.correctIndex = correct; qs.push(q); q = null; correct = -1;
  };
  for (const raw of lines) {
    const l = raw.trimEnd();
    if (!l.trim()) continue;
    if (/^Q:\s*/.test(l)) { close(); q = { prompt: l.replace(/^Q:\s*/, '').trim(), options: [] }; }
    else if (!q) throw new Error(`${where}: expected "Q:" before "${l}"`);
    else if (/^[-*]\s+/.test(l)) { if (l.startsWith('*')) { if (correct >= 0) throw new Error(`${where}: question "${q.prompt}" has two correct options`); correct = q.options.length; } q.options.push(l.replace(/^[-*]\s+/, '').trim()); }
    else if (/^>\s*/.test(l)) q.explanation = ((q.explanation ?? '') + ' ' + l.replace(/^>\s*/, '')).trim();
    else q.prompt += ' ' + l.trim();
  }
  close();
  return qs;
}

export function parseCourseText(src: string, file = 'course'): Obj {
  const sections: Section[] = [];
  src.replace(/\r\n?/g, '\n').split('\n').forEach((line, i) => {
    const m = /^:::(\w+)[ \t]*(.*)$/.exec(line);
    if (m) sections.push({ kind: m[1], arg: m[2].trim(), lines: [i + 1], text: [] });
    else if (sections.length) sections[sections.length - 1].text.push(line);
    else if (line.trim()) throw new Error(`${file}:${i + 1}: text before the first ":::" section`);
  });

  const course: Obj = { modules: [], projects: [], resources: [], prerequisites: [], objectives: [], status: 'PUBLISHED' };
  let mod: Obj | null = null, lesson: Obj | null = null, ex: Obj | null = null;
  const need = <T,>(v: T | null, what: string, s: Section) => { if (!v) throw new Error(`${file}:${s.lines[0]}: ":::${s.kind}" must come after a ${what}`); return v; };

  for (const s of sections) {
    const where = `${file}:${s.lines[0]} (:::${s.kind} ${s.arg})`;
    const body = trimBlank(s.text);
    switch (s.kind) {
      case 'course': {
        const kv: Record<string, string> = {};
        for (const l of body) { const m = /^(\w+):\s*(.*)$/.exec(l); if (m) kv[m[1]] = m[2].trim(); }
        Object.assign(course, { slug: kv.slug, title: kv.title, pathKey: kv.pathKey ?? kv.slug, category: kv.category, summary: kv.summary,
          difficulty: (kv.difficulty ?? 'beginner').toUpperCase(), estimatedHours: Number(kv.hours), coverImageUrl: kv.cover || null,
          badge: kv.badge || null, roadmapSummary: kv.roadmap || null, status: (kv.status ?? 'PUBLISHED').toUpperCase() });
        break;
      }
      case 'overview': course.overview = body.join('\n'); break;
      case 'objectives': course.objectives = bullets(body); break;
      case 'prereqs': course.prerequisites = bullets(body); break;
      case 'module': {
        const first = body[0]?.startsWith('summary:') ? body.shift()!.replace(/^summary:\s*/, '') : undefined;
        mod = { title: s.arg, summary: first, lessons: [] }; course.modules.push(mod); lesson = null; ex = null; break;
      }
      case 'lesson': {
        const [title, mins] = s.arg.split('|').map((x) => x.trim());
        lesson = { title, estimatedMinutes: Number(mins) || 10, type: 'READING', content: body.join('\n'), codeExamples: [], exercises: [] };
        need(mod, 'module', s).lessons.push(lesson); ex = null; break;
      }
      case 'code': {
        const [language, title] = s.arg.split('|').map((x) => x.trim());
        need(lesson, 'lesson', s).codeExamples.push({ language: language || 'text', title: title || 'Example', code: body.join('\n') }); break;
      }
      case 'exercise': ex = { prompt: body.join(' ').replace(/\s+/g, ' ') }; need(lesson, 'lesson', s).exercises.push(ex); break;
      case 'starter': need(ex, 'exercise', s).starterCode = body.join('\n'); break;
      case 'hint': need(ex, 'exercise', s).solutionNote = body.join(' ').replace(/\s+/g, ' '); break;
      case 'quiz': need(mod, 'module', s).quiz = { title: `${mod!.title}: quiz`, passMarkPercent: 70, questions: parseQuestions(body, where) }; break;
      case 'exam': course.finalExam = { title: `${course.title}: final exam`, passMarkPercent: 70, questions: parseQuestions(body, where) }; break;
      case 'project': {
        const [kind, title] = s.arg.split('|').map((x) => x.trim());
        course.projects.push({ title, isFinal: kind === 'final', deliverables: bullets(body), brief: body.filter((l) => !/^-\s+/.test(l)).join(' ').replace(/\s+/g, ' ').trim() }); break;
      }
      case 'resource': { const [kind, title, url] = s.arg.split('|').map((x) => x.trim()); course.resources.push({ kind, title, url }); break; }
      default: throw new Error(`${where}: unknown section ":::${s.kind}"`);
    }
  }
  return course;
}
