import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The page background and the navy shades exist in two places (the CSS variables and the Tailwind config). They must agree, and they must
// stay on the deep royal-blue measured from the reference images (page background about rgb(2..5, 10..20, 33..55)).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const css = fs.readFileSync(path.join(root, 'src/styles/index.css'), 'utf8');
const cfg = fs.readFileSync(path.join(root, 'tailwind.config.js'), 'utf8');
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

test('design tokens: --bg equals navy-950 and is the deep royal blue of the reference', () => {
  const bg = /--bg:\s*(#[0-9a-fA-F]{6})/.exec(css)![1]; const n950 = /950:\s*'(#[0-9a-fA-F]{6})'/.exec(cfg)![1];
  assert.equal(bg.toLowerCase(), n950.toLowerCase(), 'the CSS variable and the Tailwind colour must be the same');
  const [r, g, b] = rgb(bg); assert.ok(b >= 33 && b <= 60 && b > r + 25 && b > g + 15 && g < 40, `background ${bg} is not the reference's deep blue`);
});
test('design tokens: navy shades get lighter and bluer in order (950 < 900 < 800)', () => {
  const shade = (k: string) => rgb(new RegExp(`${k}:\\s*'(#[0-9a-fA-F]{6})'`).exec(cfg)![1]); const lum = (c: number[]) => c[0] + c[1] + c[2];
  assert.ok(lum(shade('950')) < lum(shade('900')) && lum(shade('900')) < lum(shade('800')));
  for (const k of ['950', '900', '800']) { const [r, , b] = shade(k); assert.ok(b > r * 3, `navy-${k} must be clearly blue`); }
});
test('design tokens: primary button and headline gradients start azure and end violet, like the reference', () => {
  const btn = /\.btn-primary \{ background: linear-gradient\(90deg, (#[0-9a-f]{6}), (#[0-9a-f]{6})\)/i.exec(css)!; const txt = /\.gradient-text \{ background: linear-gradient\(90deg, (#[0-9a-f]{6}), (#[0-9a-f]{6})\)/i.exec(css)!;
  for (const [a, z] of [[btn[1], btn[2]], [txt[1], txt[2]]]) { const [r1, g1, b1] = rgb(a), [r2, , b2] = rgb(z); assert.ok(b1 > 200 && g1 > 120 && r1 < 100, `${a} is not azure`); assert.ok(r2 > 80 && r2 < 160 && b2 > 220, `${z} is not violet`); }
});
test('design tokens: buttons never wrap their label (the phone-width defect found in the render)', () => {
  assert.match(css, /\.btn \{ white-space: nowrap;/);
});
