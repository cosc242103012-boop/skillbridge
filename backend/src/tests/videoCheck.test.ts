import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkVideoUrl } from '../lib/videoCheck';

const f = (status: number, type = 'video/mp4') => (async () => ({ ok: status >= 200 && status < 300, status, headers: { get: () => type } })) as unknown as typeof fetch;
test('video check (fake fetch only; real checking needs network): unsupported, found, missing, private, file types, timeout', async () => {
  assert.equal((await checkVideoUrl('http://evil.example/x', f(200))).kind, 'unsupported');
  assert.equal((await checkVideoUrl('https://youtu.be/dQw4w9WgXcQ', f(200))).ok, true);
  assert.match((await checkVideoUrl('https://youtu.be/dQw4w9WgXcQ', f(404))).detail, /not found/);
  assert.match((await checkVideoUrl('https://vimeo.com/76979871', f(403))).detail, /embedding is disabled or it is private/);
  assert.equal((await checkVideoUrl('https://cdn.example.com/a.mp4', f(200, 'video/mp4'))).ok, true);
  assert.match((await checkVideoUrl('https://cdn.example.com/a.mp4', f(200, 'text/html'))).detail, /not a video/);
  const slow = ((_u: string, o: any) => new Promise((_r, rej) => o.signal.addEventListener('abort', () => rej(Object.assign(new Error('x'), { name: 'AbortError' }))))) as unknown as typeof fetch;
  assert.match((await checkVideoUrl('https://youtu.be/dQw4w9WgXcQ', slow, 20)).detail, /Timed out/);
  const down = (async () => { throw new Error('getaddrinfo ENOTFOUND'); }) as unknown as typeof fetch;
  assert.match((await checkVideoUrl('https://youtu.be/dQw4w9WgXcQ', down)).detail, /Network error/);
});
