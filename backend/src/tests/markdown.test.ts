import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInline, parseMarkdown } from '../lib/markdown';
import { slugify, uniqueSlug } from '../lib/slug';

test('parses headings, paragraphs, lists, code fences and callouts', () => {
  const b = parseMarkdown('## Title\n\nSome **bold** and `code` text\nsecond line.\n\n- one\n- two\n\n1. a\n2. b\n\n```js\nconst x = 1;\n\nconsole.log(x);\n```\n\n> **Tip:** use it.\n> more');
  assert.deepEqual(b.map((x) => x.type), ['heading', 'paragraph', 'list', 'list', 'code', 'callout']);
  assert.equal((b[2] as { ordered: boolean }).ordered, false); assert.equal((b[3] as { ordered: boolean }).ordered, true);
  assert.equal((b[4] as { code: string }).code, 'const x = 1;\n\nconsole.log(x);'); assert.equal((b[4] as { language: string }).language, 'js');
  assert.equal((b[5] as { kind: string }).kind, 'tip');
  assert.equal((b[1] as { inline: { text: string }[] }).inline.map((i) => i.text).join(''), 'Some bold and code text second line.');
});
test('unsafe link schemes are not turned into links and raw HTML stays plain text', () => {
  const inl = parseInline('[x](javascript:alert(1)) and [ok](https://example.com) <script>alert(1)</script>');
  assert.equal(inl.filter((i) => i.t === 'link').length, 1); assert.equal(inl.find((i) => i.t === 'link')?.href, 'https://example.com');
  assert.ok(inl.some((i) => i.t === 'text' && i.text.includes('<script>'))); // rendered as text by React, never as HTML
});
test('unterminated code fence and odd input never hang or throw', () => {
  assert.ok(parseMarkdown('```js\nno end').length === 1); assert.deepEqual(parseMarkdown(''), []); parseMarkdown('####### x\n>\n-\n1.');
});
test('slugs are url-safe and unique', () => {
  assert.equal(slugify('  Hello, World! Ünï  '), 'hello-world-uni'); assert.equal(slugify('***'), 'item');
  const taken = new Set<string>(); assert.deepEqual([uniqueSlug('HTML', taken), uniqueSlug('HTML', taken), uniqueSlug('html', taken)], ['html', 'html-2', 'html-3']);
});
