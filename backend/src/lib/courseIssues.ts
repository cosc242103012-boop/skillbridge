// Turns zod issues into messages an admin can act on, e.g. "Stage 2, lesson 1: content: String must contain at least 20 character(s)".
export function describeIssues(issues: { path: (string | number)[]; message: string }[], max = 5): string[] {
  return issues.slice(0, max).map((i) => {
    const where: string[] = []; let rest: string[] = [];
    for (let k = 0; k < i.path.length; k++) {
      const seg = i.path[k], next = i.path[k + 1];
      if (seg === 'modules' && typeof next === 'number') { where.push(`Stage ${next + 1}`); k++; }
      else if (seg === 'lessons' && typeof next === 'number') { where.push(`lesson ${next + 1}`); k++; }
      else if (seg === 'questions' && typeof next === 'number') { where.push(`question ${next + 1}`); k++; }
      else if (seg === 'exercises' && typeof next === 'number') { where.push(`exercise ${next + 1}`); k++; }
      else if (seg === 'projects' && typeof next === 'number') { where.push(`project ${next + 1}`); k++; }
      else if (seg === 'resources' && typeof next === 'number') { where.push(`resource ${next + 1}`); k++; }
      else if (seg === 'quiz') where.push('quiz');
      else if (seg === 'finalExam') where.push('Final exam');
      else rest.push(String(seg));
    }
    return `${where.length ? where.join(', ') + ': ' : ''}${rest.length ? rest.join('.') + ' - ' : ''}${i.message}`;
  });
}
