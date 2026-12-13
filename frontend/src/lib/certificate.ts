// Same forgiving parsing the server uses, so people can paste an ID in any case or without hyphens.
export function normalizeCertificateInput(input: string): string {
  const raw = input.toUpperCase().replace(/[\s\-_]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  const m = /^SB(\d{4})([0-9A-Z]{8})([0-9A-Z])$/.exec(raw);
  return m ? `SB-${m[1]}-${m[2].slice(0, 4)}-${m[2].slice(4)}-${m[3]}` : input.trim();
}
export const looksLikeCertificateNo = (input: string) => /^SB-\d{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]$/.test(normalizeCertificateInput(input));

export const formatDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
export const LEVEL_TONES = ['text-slate-300', 'text-sky-300', 'text-brand-bright', 'text-purple-300', 'text-emerald-300'] as const;
