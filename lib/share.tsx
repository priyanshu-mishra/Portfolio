import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { site } from '@/content/site';

// Converted from the next/font woff2 files (both SIL OFL); ImageResponse needs TTF/OTF.
const serif = await readFile(join(process.cwd(), 'assets/fonts/InstrumentSerif-Regular.ttf'));
const mono = await readFile(join(process.cwd(), 'assets/fonts/GeistMono-Regular.ttf'));

const address = site.url.replace('https://', '');

export const size = { width: 1200, height: 630 };

const INK = '#0E0E0E';
const PAPER = '#FFFFFF';
const PIN = '#D23A1C';

/** A dotted sphere: a Fibonacci lattice, tilted, front hemisphere only, dimmer toward the limb. */
function sphereDots(r: number, n = 420) {
  const tilt = 0.38;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const dots: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < n; i++) {
    const y0 = 1 - (2 * (i + 0.5)) / n;
    const rad = Math.sqrt(1 - y0 * y0);
    const th = golden * i;
    const x = Math.cos(th) * rad;
    const z0 = Math.sin(th) * rad;
    const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
    const z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);
    if (z > 0) dots.push({ x: x * r, y: -y * r, z });
  }
  return dots;
}

/** The share image: his name, or a page's own title with his name above it. */
export function shareImage(page?: { title: string; line: string }) {
  const R = 220;
  const C = 250;
  const dots = sphereDots(R);
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: PAPER, color: INK, padding: '72px 80px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1 }}>
          <div style={{ display: 'flex', fontFamily: 'Geist Mono', fontSize: 20, letterSpacing: 0.5, opacity: 0.6 }}>{page ? `${site.name} · ${address}` : address}</div>
          {page ? (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontFamily: 'Instrument Serif', fontSize: page.title.length > 34 ? 66 : 92, lineHeight: 1, letterSpacing: -1.5 }}>{page.title}</div>
              <div style={{ display: 'flex', marginTop: 28, fontFamily: 'Geist Mono', fontSize: 21, lineHeight: 1.45 }}>{page.line}</div>
            </div>
          ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontFamily: 'Instrument Serif', fontSize: 132, lineHeight: 0.95, letterSpacing: -2 }}>Priyanshu</div>
            <div style={{ display: 'flex', fontFamily: 'Instrument Serif', fontSize: 132, lineHeight: 0.95, letterSpacing: -2 }}>Mishra</div>
            <div style={{ display: 'flex', width: 420, height: 1, background: INK, opacity: 0.3, margin: '36px 0 24px' }} />
            <div style={{ display: 'flex', fontFamily: 'Geist Mono', fontSize: 22, letterSpacing: 0.3 }}>MSc FinTech, Frankfurt School. I build things to see how they work.</div>
          </div>
          )}
        </div>
        <svg width={C * 2} height={C * 2} viewBox={`${-C} ${-C} ${C * 2} ${C * 2}`} style={{ alignSelf: 'center', flexShrink: 0, ...(page && { marginLeft: 30, marginRight: -260 }) }}>
          <circle cx={0} cy={0} r={R} fill="none" stroke={INK} strokeOpacity={0.25} strokeWidth={1} />
          {dots.map((d, i) => (
            <circle key={i} cx={d.x.toFixed(1)} cy={d.y.toFixed(1)} r={(1.4 + d.z * 1.6).toFixed(2)} fill={INK} fillOpacity={(0.18 + d.z * 0.7).toFixed(2)} />
          ))}
          <circle cx={R * 0.52} cy={-R * 0.48} r={7} fill={PIN} />
        </svg>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Instrument Serif', data: serif, style: 'normal', weight: 400 },
        { name: 'Geist Mono', data: mono, style: 'normal', weight: 400 },
      ],
    },
  );
}
