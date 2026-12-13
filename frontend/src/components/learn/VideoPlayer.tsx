import { PlayCircle } from 'lucide-react';
import { parseVideoUrl } from '../../lib/video';

// Embeds only allow-listed hosts (YouTube privacy mode, Vimeo, direct https video files); anything else is shown as a plain link.
export default function VideoPlayer({ url, title }: { url: string; title: string }) {
  const v = parseVideoUrl(url);
  if (!v) return <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-[var(--muted)]">This lesson's video link is not supported for embedding.</p>;
  return (
    <figure className="mb-8">
      <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black">
        {v.kind === 'file'
          ? <video controls preload="metadata" className="h-full w-full" aria-label={title}><source src={v.embedUrl} />Your browser cannot play this video.</video>
          : <iframe src={v.embedUrl} title={`Video: ${title}`} className="absolute inset-0 h-full w-full" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" />}
      </div>
      <figcaption className="mt-2 flex items-center gap-1.5 text-xs text-[var(--muted)]"><PlayCircle size={14} />Video lesson. The written notes below cover the same material.</figcaption>
    </figure>
  );
}
