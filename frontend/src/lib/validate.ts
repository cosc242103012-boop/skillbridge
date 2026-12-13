// Client-side mirror of the server's rules, for instant feedback. The server remains the source of truth.
export type Errors = Record<string, string>;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function passwordIssues(pw: string): string[] {
  const out: string[] = [];
  if (pw.length < 10) out.push('At least 10 characters');
  if (!/[A-Za-z]/.test(pw)) out.push('A letter');
  if (!/[0-9]/.test(pw)) out.push('A number');
  return out;
}
export const passwordScore = (pw: string): number => {
  let s = 0;
  if (pw.length >= 10) s++; if (pw.length >= 14) s++; if (/[A-Za-z]/.test(pw) && /[0-9]/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s; // 0-4
};

export function validateLogin(v: { email: string; password: string }): Errors {
  const e: Errors = {};
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address.';
  if (!v.password) e.password = 'Enter your password.';
  return e;
}
export function validateRegister(v: { role: 'STUDENT' | 'EMPLOYER'; fullName: string; email: string; password: string; companyName?: string }): Errors {
  const e: Errors = {};
  if (v.fullName.trim().length < 2) e.fullName = 'Enter your full name.';
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address.';
  const issues = passwordIssues(v.password);
  if (issues.length) e.password = `Password needs: ${issues.join(', ').toLowerCase()}.`;
  if (v.role === 'EMPLOYER' && (v.companyName ?? '').trim().length < 2) e.companyName = 'Enter your company name.';
  return e;
}

export function validateContact(v: { name: string; email: string; subject: string; message: string }): Errors {
  const e: Errors = {};
  if (v.name.trim().length < 2) e.name = 'Enter your name (at least 2 characters).';
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address.';
  if (v.subject.trim().length < 3) e.subject = 'Enter a short subject.';
  if (v.message.trim().length < 10) e.message = 'Write at least 10 characters.';
  else if (v.message.trim().length > 2000) e.message = 'Keep the message under 2000 characters.';
  return e;
}
export function validateNewPassword(v: { password: string; confirm: string }): Errors {
  const e: Errors = {}; const issues = passwordIssues(v.password);
  if (issues.length) e.password = `Password needs: ${issues.join(', ').toLowerCase()}.`;
  if (v.confirm !== v.password) e.confirm = 'The two passwords do not match.';
  return e;
}
