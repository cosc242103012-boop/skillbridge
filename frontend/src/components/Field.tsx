import { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface Common { id: string; label: string; error?: string; hint?: string }
export function Field({ id, label, error, hint, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div><label htmlFor={id} className="mb-1.5 block text-sm">{label}</label>
      <input id={id} name={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
      {hint && !error && <p className="mt-1.5 text-xs text-[var(--muted)]">{hint}</p>}
      <FieldError id={id} error={error} /></div>
  );
}
export function TextArea({ id, label, error, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div><label htmlFor={id} className="mb-1.5 block text-sm">{label}</label>
      <textarea id={id} name={id} rows={4} className="input" aria-invalid={!!error} {...rest} /><FieldError id={id} error={error} /></div>
  );
}
function FieldError({ id, error }: { id: string; error?: string }) {
  return <AnimatePresence>{error && <motion.p id={`${id}-err`} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1.5 text-sm text-red-400">{error}</motion.p>}</AnimatePresence>;
}
