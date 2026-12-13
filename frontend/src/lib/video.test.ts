import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseVideoUrl } from './video';

test('video: allowed hosts become privacy-friendly embed URLs', () => {
  const yt = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
  for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ']) assert.deepEqual(parseVideoUrl(u), { kind: 'youtube', embedUrl: yt });
  assert.equal(parseVideoUrl('https://vimeo.com/76979871')!.embedUrl, 'https://player.vimeo.com/video/76979871');
  assert.equal(parseVideoUrl('https://cdn.example.com/a.webm')!.kind, 'file');
});
test('video: anything else is refused (no arbitrary iframes)', () => {
  for (const u of ['http://youtu.be/dQw4w9WgXcQ', 'https://evil.example/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)', 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ', 'https://cdn.example.com/x.html', '']) assert.equal(parseVideoUrl(u), null, u);
});
