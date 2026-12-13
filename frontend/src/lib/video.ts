// Video lessons may only embed a small allow-list of hosts, so an editor can never inject an arbitrary iframe or script.
// Identical logic lives in frontend/src/lib/video.ts (the browser cannot import from the backend).
export type VideoKind = 'youtube' | 'vimeo' | 'file';
export interface VideoSource { kind: VideoKind; embedUrl: string }
const YT_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const YT_ID = /^[\w-]{11}$/;

export function parseVideoUrl(input: string): VideoSource | null {
  let u: URL;
  try { u = new URL(input.trim()); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.toLowerCase();
  if (host === 'youtu.be') { const id = u.pathname.slice(1).split('/')[0]; return YT_ID.test(id) ? { kind: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${id}` } : null; }
  if (YT_HOSTS.has(host)) {
    const m = /^\/embed\/([\w-]{11})$/.exec(u.pathname); const id = u.pathname === '/watch' ? u.searchParams.get('v') ?? '' : m ? m[1] : '';
    return YT_ID.test(id) ? { kind: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${id}` } : null;
  }
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const m = /^\/(?:video\/)?(\d{6,12})\/?$/.exec(u.pathname);
    return m ? { kind: 'vimeo', embedUrl: `https://player.vimeo.com/video/${m[1]}` } : null;
  }
  if (/\.(mp4|webm|ogg)$/i.test(u.pathname) && !u.username && !u.password) return { kind: 'file', embedUrl: u.toString() };
  return null;
}
export const isAllowedVideoUrl = (v: string) => parseVideoUrl(v) !== null;
