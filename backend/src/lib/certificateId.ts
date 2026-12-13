// Certificate numbers look like SB-2026-7K3M-9QX4-R: year, 8 random characters, and one check character.
// The check character catches mistyped IDs on the verification page before any database lookup.
import { randomBytes } from 'node:crypto';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // 32 characters, no I, L, O or U
const val = (c: string) => ALPHABET.indexOf(c);

// Odd weights are invertible modulo 32, so changing any single character always changes the check value.
const check = (payload: string) => {
  let sum = 0;
  for (let i = 0; i < payload.length; i++) { const v = payload[i] >= '0' && payload[i] <= '9' && i < 4 ? Number(payload[i]) : val(payload[i]); sum += (2 * i + 1) * v; }
  return ALPHABET[sum % 32];
};

const format = (year: string, body: string, chk: string) => `SB-${year}-${body.slice(0, 4)}-${body.slice(4)}-${chk}`;

export function generateCertificateNo(now = new Date(), bytes: Uint8Array = randomBytes(8)): string {
  const year = String(now.getUTCFullYear());
  let body = '';
  for (let i = 0; i < 8; i++) body += ALPHABET[bytes[i] & 31]; // 256 is a multiple of 32, so there is no modulo bias
  return format(year, body, check(year + body));
}

// Accepts any case, spaces or missing hyphens, and Crockford look-alikes (O to 0, I and L to 1).
export function parseCertificateNo(input: string): { ok: true; canonical: string } | { ok: false } {
  const s = input.toUpperCase().replace(/[\s\-_]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  const m = /^SB(\d{4})([0-9A-Z]{8})([0-9A-Z])$/.exec(s);
  if (!m || [...m[2], m[3]].some((c) => val(c) < 0)) return { ok: false };
  if (check(m[1] + m[2]) !== m[3]) return { ok: false };
  return { ok: true, canonical: format(m[1], m[2], m[3]) };
}
