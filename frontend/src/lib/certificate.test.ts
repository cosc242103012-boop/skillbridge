import test from 'node:test';
import assert from 'node:assert/strict';
import { looksLikeCertificateNo, normalizeCertificateInput } from './certificate';

test('IDs pasted in any case, with spaces or without hyphens are normalised', () => {
  for (const v of ['sb-2026-7k3m-9qx4-r', 'SB 2026 7K3M 9QX4 R', 'SB20267K3M9QX4R', '  sb2026-7k3m9qx4r ']) assert.equal(normalizeCertificateInput(v), 'SB-2026-7K3M-9QX4-R', v);
});
test('look-alike letters are corrected (O to 0, I and L to 1)', () => assert.equal(normalizeCertificateInput('SB-2O26-7K3M-9QX4-R'), 'SB-2026-7K3M-9QX4-R'));
test('things that are not IDs are left alone and rejected', () => {
  assert.equal(normalizeCertificateInput('  hello '), 'hello');
  for (const v of ['', 'SB-2026', 'SB-2026-7K3M-9QX4', '<script>', 'XX-2026-7K3M-9QX4-R']) assert.equal(looksLikeCertificateNo(v), false, v);
  assert.equal(looksLikeCertificateNo('sb 2026 7k3m 9qx4 r'), true);
});
