// Checks that a lesson video link really exists. Needs network access, so it is run by `npm run content:check-videos` on your machine
// (the logic is unit-tested with a fake fetch). It never invents or "fixes" links; it only reports.
import { parseVideoUrl } from './video';
export type VideoCheck = { url: string; ok: boolean; kind: string; detail: string };

export async function checkVideoUrl(url: string, fetchImpl: typeof fetch = fetch, timeoutMs = 10_000): Promise<VideoCheck> {
  const v = parseVideoUrl(url);
  if (!v) return { url, ok: false, kind: 'unsupported', detail: 'Not an allowed video link (https YouTube, Vimeo or a direct .mp4/.webm/.ogg file).' };
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    if (v.kind === 'youtube' || v.kind === 'vimeo') {
      const api = v.kind === 'youtube' ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}` : `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`;
      const r = await fetchImpl(api, { signal: ctl.signal });
      return r.ok ? { url, ok: true, kind: v.kind, detail: 'Video exists and allows embedding.' } : { url, ok: false, kind: v.kind, detail: r.status === 404 ? 'Video not found (removed or private).' : r.status === 401 || r.status === 403 ? 'Video exists but embedding is disabled or it is private.' : `Provider answered HTTP ${r.status}.` };
    }
    const r = await fetchImpl(v.embedUrl, { method: 'HEAD', signal: ctl.signal });
    const type = r.headers.get('content-type') ?? '';
    return r.ok && /^(video|application\/ogg|application\/octet-stream)/i.test(type) ? { url, ok: true, kind: 'file', detail: `File reachable (${type}).` } : { url, ok: false, kind: 'file', detail: r.ok ? `Reachable but content type is "${type}", not a video.` : `HTTP ${r.status}.` };
  } catch (e) { return { url, ok: false, kind: v.kind, detail: (e as Error).name === 'AbortError' ? 'Timed out.' : `Network error: ${(e as Error).message}` }; }
  finally { clearTimeout(timer); }
}
