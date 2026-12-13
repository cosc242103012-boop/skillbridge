// CSV for report downloads. RFC 4180 quoting, a UTF-8 BOM so Excel shows Urdu/Arabic names correctly,
// and protection against spreadsheet formula injection: text starting with = + - @ (or tab/CR) is prefixed with an apostrophe.
export interface CsvColumn { key: string; label: string }
const FORMULA = /^[=+\-@\t\r]/;

export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (typeof v === 'string' && FORMULA.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(columns: CsvColumn[], rows: Record<string, unknown>[]): string {
  const lines = [columns.map((c) => csvCell(c.label)).join(',')];
  for (const r of rows) lines.push(columns.map((c) => csvCell(r[c.key])).join(','));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
