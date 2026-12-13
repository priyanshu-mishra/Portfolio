import Image from 'next/image';
import { listPhotos } from '@/lib/photos';

const caption = (src: string) => src.split('/').pop()!.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');

/** A contact sheet: every image in public/photos as a 3:2 frame with its file name. */
export function ContactSheet() {
  const photos = listPhotos();
  if (!photos.length) return <p className="empty">Contact sheet coming.</p>;
  return (
    <ul className="sheet">
      {photos.map((src, i) => (
        <li key={src}>
          <div className="frame"><Image src={src} alt={caption(src)} fill sizes="(max-width: 860px) 50vw, 20vw" /></div>
          <span className="mono">{String(i + 1).padStart(2, '0')} · {caption(src)}</span>
        </li>
      ))}
    </ul>
  );
}
