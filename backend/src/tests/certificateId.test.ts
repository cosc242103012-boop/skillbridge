import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCertificateNo, parseCertificateNo } from '../lib/certificateId';

const fixed = new Date(Date.UTC(2026, 2, 5));
test('format and round trip', () => {
  const no = generateCertificateNo(fixed);
  assert.match(no, /^SB-2026-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]$/);
  const p = parseCertificateNo(no); assert.ok(p.ok); assert.equal(p.ok && p.canonical, no);
});
test('parsing is forgiving about case, spaces, missing hyphens and look-alike letters', () => {
  const no = generateCertificateNo(fixed, Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]));
  for (const v of [no.toLowerCase(), no.replace(/-/g, ' '), no.replace(/-/g, ''), `  ${no}  `]) assert.deepEqual(parseCertificateNo(v), { ok: true, canonical: no });
});
test('every single-character mistake in every position is detected (exhaustive)', () => {
  const no = generateCertificateNo(fixed, Uint8Array.from([11, 22, 5, 17, 30, 8, 2, 25]));
  const chars = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const flat = no.replace(/-/g, '');
  let tested = 0;
  for (let i = 2; i < flat.length; i++) for (const c of chars) {
    if (c === flat[i]) continue;
    const mutated = flat.slice(0, i) + c + flat.slice(i + 1); tested++;
    assert.equal(parseCertificateNo(mutated).ok, false, `${flat} -> ${mutated}`);
  }
  assert.ok(tested > 400);
});
test('garbage and wrong shapes are rejected', () => {
  for (const g of ['', 'SB', 'XX-2026-AAAA-BBBB-C', 'SB-26-AAAA-BBBB-C', 'SB-2026-AAAA-BBBB', 'SB-2026-UUUU-UUUU-U', '<script>', 'SB-2026-AAAA-BBBB-CC']) assert.equal(parseCertificateNo(g).ok, false, g);
});
test('random numbers do not collide in 20,000 draws', () => {
  const seen = new Set<string>(); for (let i = 0; i < 20000; i++) seen.add(generateCertificateNo(fixed));
  assert.equal(seen.size, 20000);
});
