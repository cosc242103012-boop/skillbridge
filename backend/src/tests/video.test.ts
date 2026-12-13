import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseVideoUrl } from '../lib/video';
import { lessonSchema } from '../lib/courseSchema';

test('video: accepted forms normalise to privacy-friendly embed URLs', () => {
  const yt = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
  for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5', 'https://youtu.be/dQw4w9WgXcQ?si=x', 'https://m.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ']) assert.deepEqual(parseVideoUrl(u), { kind: 'youtube', embedUrl: yt }, u);
  assert.deepEqual(parseVideoUrl('https://vimeo.com/76979871'), { kind: 'vimeo', embedUrl: 'https://player.vimeo.com/video/76979871' });
  assert.equal(parseVideoUrl('https://cdn.example.com/lessons/intro.MP4')!.kind, 'file');
});
test('video: everything else is refused', () => {
  for (const u of ['http://youtu.be/dQw4w9WgXcQ', 'https://evil.example/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=short', 'https://www.youtube.com/playlist?list=abc', 'javascript:alert(1)', 'https://user:pw@cdn.example.com/a.mp4', 'https://cdn.example.com/page.html', 'https://vimeo.com/channels/staffpicks', 'not a url', '', 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ'])
    assert.equal(parseVideoUrl(u), null, u);
});
test('video: the course content schema enforces the allow-list but still allows no video', () => {
  const base = { title: 'Intro', type: 'VIDEO', content: 'x'.repeat(60), estimatedMinutes: 8 };
  assert.equal(lessonSchema.safeParse({ ...base, videoUrl: 'https://evil.example/x' }).success, false);
  const ok = lessonSchema.safeParse({ ...base, videoUrl: 'https://youtu.be/dQw4w9WgXcQ' }); assert.equal(ok.success, true, JSON.stringify((ok as any).error?.issues));
  assert.equal(lessonSchema.parse({ ...base, videoUrl: '' }).videoUrl, null);
  assert.equal(lessonSchema.parse(base).videoUrl, null);
});
