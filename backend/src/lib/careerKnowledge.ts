// Career knowledge base: canonical skills (with aliases), roles, tips. Loaded from content/ai/career-knowledge.json and validated by tests.
import fs from 'node:fs';
import path from 'node:path';

export interface SkillInfo { name: string; aliases: string[]; courses: string[]; assessments: string[]; evidenceTerms: string[]; relatedTo: string[]; practice?: string }
export interface RoleInfo { key: string; title: string; aliases: string[]; summary: string; core: string[]; growth: string[]; courses: string[]; interview: string[] }
export interface KnowledgeBase { skills: SkillInfo[]; starter: string[]; roles: RoleInfo[]; tips: Record<'resume' | 'interview' | 'portfolio' | 'applications', string[]> }

let cached: KnowledgeBase | null = null;
export function loadKnowledge(file = path.resolve(__dirname, '../../../content/ai/career-knowledge.json')): KnowledgeBase {
  if (file.endsWith('career-knowledge.json') && cached) return cached;
  const kb = JSON.parse(fs.readFileSync(file, 'utf8')) as KnowledgeBase;
  if (file.endsWith('career-knowledge.json')) cached = kb;
  return kb;
}

export const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9+#.& ]/g, ' ').replace(/\s+/g, ' ').trim();
// Words that are also ordinary English, so they are not treated as a skill mention when found inside a sentence.
const AMBIGUOUS_IN_TEXT = new Set(['rest', 'api', 'apis', 'prototype', 'database']);

export interface KbIndex {
  kb: KnowledgeBase;
  /** Canonical skill name for any spelling the knowledge base knows; unknown names are returned trimmed. */
  canon(name: string): string;
  skill(name: string): SkillInfo | undefined;
  role(key: string): RoleInfo | undefined;
  /** Every spelling the knowledge base knows for a skill (canonical name plus aliases); an unknown name stands for itself. */
  variants(name: string): string[];
  skillsIn(text: string): string[];
  roleIn(text: string): RoleInfo | undefined;
}
export function indexKnowledge(kb: KnowledgeBase): KbIndex {
  const byAlias = new Map<string, SkillInfo>(); const byName = new Map<string, SkillInfo>();
  for (const s of kb.skills) { byName.set(norm(s.name), s); byAlias.set(norm(s.name), s); for (const a of s.aliases) byAlias.set(norm(a), s); }
  const wordRe = (t: string) => new RegExp(`(^|[^a-z0-9+#.])${t.replace(/[.+#*?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9+#])`);
  const skillTerms = kb.skills.flatMap((s) => [s.name, ...s.aliases].map(norm).filter((t) => t.length >= 2 && !AMBIGUOUS_IN_TEXT.has(t)).map((t) => ({ t, s, re: wordRe(t) })));
  const roleTerms = kb.roles.flatMap((r) => [r.title, r.key.replace(/-/g, ' '), ...r.aliases].map(norm).map((t) => ({ t, r, re: wordRe(t) })));
  return {
    kb,
    canon: (name) => byAlias.get(norm(name))?.name ?? name.trim().replace(/\s+/g, ' '),
    skill: (name) => byAlias.get(norm(name)),
    variants(name) { const s = byAlias.get(norm(name)); return s ? [s.name, ...s.aliases] : [name.trim()]; },
    role: (key) => kb.roles.find((r) => r.key === key),
    skillsIn(text) { const n = norm(text); return [...new Set(skillTerms.filter(({ re }) => re.test(n)).map(({ s }) => s.name))]; },
    roleIn(text) { const n = norm(text); const hits = roleTerms.filter(({ re }) => re.test(n)).sort((a, b) => b.t.length - a.t.length); return hits[0]?.r; },
  };
}
