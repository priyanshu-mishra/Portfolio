'use client';

import { useState } from 'react';
import { address, attachVideo, recordedOn, type Preview } from './media';
import './preview.css';

/** Touch screens and narrow windows: the poster sits under the project's text and plays on a tap. */
export function InlinePreview({ item }: { item: Preview }) {
  const [playing, setPlaying] = useState(false);
  const file = `/previews/${item.slug}`;
  return (
    <figure className="peek-inline">
      <button type="button" onClick={() => setPlaying(!playing)} aria-label={`${playing ? 'Stop' : 'Play'} the recording of ${item.title}`}>
        {playing ? <video ref={attachVideo} data-src={`${file}.mp4`} poster={`${file}.webp`} loop muted playsInline />
          // eslint-disable-next-line @next/next/no-img-element -- a ready-made 960px webp
          : <img src={`${file}.webp`} alt="" width={960} height={600} loading="lazy" />}
        <span>{playing ? 'Stop' : 'Play'}</span>
      </button>
      <figcaption><span>{address(item.live)}</span><span>recorded {recordedOn(item.slug)}</span></figcaption>
    </figure>
  );
}
