// Parser for content/assessments/*.assessment.md
//   :::assessment   key: value lines (slug, title, skill, description, minutes, pass, course)
//   :::questions    T: Topic   (applies to the questions below it)
//                   Q: single-choice question        QM: select-all question        QS: short practical answer
//                   | code line (optional, shown above the options)
//                   - wrong option / * correct option / = accepted short answer / > explanation
type Obj = Record<string, any>;

export function parseAssessmentText(src: string, file = 'assessment'): Obj {
  const out: Obj = { questions: [], status: 'PUBLISHED' };
  let section = '', topic: string | null = null, q: Obj | null = null;
  const meta: Record<string, string> = {};
  const close = () => { if (q) { out.questions.push(q); q = null; } };

  src.replace(/\r\n?/g, '\n').split('\n').forEach((raw, i) => {
    const line = raw.replace(/\s+$/, '');
    const where = `${file}:${i + 1}`;
    const head = /^:::(\w+)\s*$/.exec(line);
    if (head) { close(); section = head[1]; if (!['assessment', 'questions'].includes(section)) throw new Error(`${where}: unknown section ":::${section}"`); return; }
    if (!line.trim()) return;
    if (section === 'assessment') { const m = /^(\w+):\s*(.*)$/.exec(line); if (m) meta[m[1]] = m[2].trim(); return; }
    if (section !== 'questions') throw new Error(`${where}: text before the first ":::" section`);

    let m: RegExpExecArray | null;
    if ((m = /^T:\s*(.+)$/.exec(line))) { close(); topic = m[1].trim(); }
    else if ((m = /^(QM|QS|Q):\s*(.+)$/.exec(line))) { close(); q = { kind: m[1] === 'QM' ? 'MULTIPLE' : m[1] === 'QS' ? 'SHORT' : 'SINGLE', prompt: m[2].trim(), topic, options: [], acceptedAnswers: [], correctIndexes: [] }; }
    else if (!q) throw new Error(`${where}: expected "T:" or a "Q:" line before "${line.slice(0, 40)}"`);
    else if (line.startsWith('|')) q.code = (q.code ? q.code + '\n' : '') + line.replace(/^\|\s?/, '');
    else if ((m = /^([-*])\s+(.+)$/.exec(line))) { if (m[1] === '*') q.correctIndexes.push(q.options.length); q.options.push(m[2].trim()); }
    else if ((m = /^=\s*(.+)$/.exec(line))) q.acceptedAnswers.push(m[1].trim());
    else if ((m = /^>\s*(.+)$/.exec(line))) q.explanation = ((q.explanation ?? '') + ' ' + m[1]).trim();
    else q.prompt += ' ' + line.trim();
  });
  close();
  for (const x of out.questions) { if (x.kind === 'SINGLE') x.correctIndex = x.correctIndexes[0]; }
  Object.assign(out, { slug: meta.slug, title: meta.title, skill: meta.skill, description: meta.description, estimatedMinutes: Number(meta.minutes) || 15, passMarkPercent: Number(meta.pass) || 60, relatedCourseSlug: meta.course || null });
  return out;
}
