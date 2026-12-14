'use client';
/**
 * The seismograph: public commit activity as one pen trace, in two strips on one time axis.
 *
 * (a) The full record, 1 Aug 2025 to the snapshot date. Every active day (binned to a few pixels on
 *     narrow screens) draws a damped wiggle with amplitude ∝ √commits; quiet months are a flat line.
 *     Log marks from /now sit above it as ticks (single dates) and thin brackets (ranges).
 * (b) The last 56 days, magnified, with a bracket drawn down from (a). Each repo burst carries an HTML
 *     link (name + commit count), so the labels stay crisp, focusable and keyboard-reachable.
 *
 * The SVG is drawn in CSS pixels (viewBox = measured width), so 1 px strokes land on the pixel grid
 * and 10.5 px mono labels never scale down on a phone.
 *
 * Reveal: one rAF timeline on the first intersection (threshold 0.4): pen sweeps (a), the bracket
 * draws, pen sweeps (b), labels fade in. As the pen crosses each repo's burst it calls splashAt()
 * (≤ 5 calls, ≥ 600 ms apart). Reduced motion (OS or palette, read via lib/prefs) shows the final
 * frame and never splashes. It does not loop.
 */
import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import activity from '@/content/data/activity.json';
import { splashAt } from '@/components/stage/bridge';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import './seismograph.css';

type Mark = { date: string; end?: string; label: string };
type Repo = { id: string; name: string; url: string; href: string; total: number; first: string; last: string; days: [string, number][]; stale?: boolean };
const DATA = activity as { source: string; snapshot: string; repos: Repo[] };

/* ── time ─────────────────────────────────────────────────────────── */
const DAY = 86_400_000;
const dayNum = (iso: string) => Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY);
const isoOf = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
/** A PartialDate ('YYYY' | 'YYYY-MM' | 'YYYY-MM-DD') as its first or last day. */
function partial(d: string, edge: 'start' | 'end') {
  const y = +d.slice(0, 4), m = d.length >= 7 ? +d.slice(5, 7) : (edge === 'start' ? 1 : 12);
  if (d.length >= 10) return dayNum(d);
  return edge === 'start' ? Math.floor(Date.UTC(y, m - 1, 1) / DAY) : Math.floor(Date.UTC(y, m, 0) / DAY);
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmtLong = (iso: string) => `${+iso.slice(8, 10)} ${MONTH[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
const fmtShort = (n: number) => { const d = new Date(n * DAY); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };

const START = dayNum('2025-08-01');
const END = dayNum(DATA.snapshot);
const ZOOM_DAYS = 56;
const Z0 = END - ZOOM_DAYS + 1;

/** Commits per day, all repos combined. */
const COMBINED = (() => {
  const m = new Map<number, number>();
  for (const r of DATA.repos) for (const [d, c] of r.days) m.set(dayNum(d), (m.get(dayNum(d)) ?? 0) + c);
  return [...m.entries()].sort((a, b) => a[0] - b[0]);
})();
const TOTAL = DATA.repos.reduce((s, r) => s + r.total, 0);
const FIRST = DATA.repos.reduce((f, r) => (r.first < f ? r.first : f), DATA.snapshot);
const BUSIEST = COMBINED.reduce((b, e) => (e[1] > b[1] ? e : b), [START, 0] as [number, number]);
const TITLE = `${TOTAL} public commits across ${DATA.repos.length} repositories, ${fmtLong(FIRST)} to ${fmtLong(DATA.snapshot)}; busiest day ${fmtLong(isoOf(BUSIEST[0]))} (${BUSIEST[1]}).`;

/* ── geometry (CSS px) ─────────────────────────────────────────────── */
const CH = 0.6 * 10.5; // Geist Mono advance at 10.5 px
const MARK_LANE = 6, MARK_LANES = 3;
const A_TOP = MARK_LANE * MARK_LANES + 8; // trace (a) box top
const A_H = 64;
const A_AXIS = 18;
const GAP = 34; // connector
const LBL_LANE = 17;
const B_H = 76;
const B_AXIS = 20;
const r1 = (v: number) => Math.round(v * 10) / 10;
const crisp = (v: number) => Math.round(v) + 0.5;

/** One damped wiggle: a kick up, overshoot down, settle. w = half-width, a = amplitude. */
const wiggle = (x: number, y0: number, a: number, w: number) =>
  `L${r1(x - w)},${y0}L${r1(x - w / 2)},${r1(y0 - a)}L${r1(x)},${r1(y0 + 0.7 * a)}L${r1(x + w / 2)},${r1(y0 - 0.4 * a)}L${r1(x + w)},${r1(y0 + 0.15 * a)}L${r1(x + 1.5 * w)},${y0}`;

function trace(points: { x: number; c: number }[], cmax: number, y0: number, amp: number, w: number, x0: number, x1: number) {
  let d = `M${r1(x0)},${y0}`;
  for (const p of points) d += wiggle(p.x, y0, amp * Math.sqrt(p.c / cmax), w);
  return d + `L${r1(x1)},${y0}`;
}

type Placed = { left: number; lane: number; x: number };
/**
 * Greedy lane packing for labels anchored at x. Lane 0 sits nearest the trace; a label in lane k drops
 * a leader through lanes 0..k-1, so no label may cover another label's leader. Labels read left to
 * right from the leader, or end at it when they would run off the right edge.
 */
function pack(items: { x: number; width: number }[], W: number, lanes: number, pad = 8): Placed[] {
  const placed: (Placed & { right: number })[] = [];
  const clear = (left: number, right: number, lane: number, x: number) => placed.every((p) =>
    !(p.lane === lane && left < p.right + pad && right + pad > p.left) // same lane: no overlap
    && !(p.lane > lane && p.x > left - 3 && p.x < right + 3) // a higher label's leader passes through
    && !(p.lane < lane && x > p.left - 3 && x < p.right + 3)); // this leader would pass through
  const xs = items.map((it) => it.x);
  return items.map(({ x, width }, i) => {
    const anchors = [Math.max(0, x - 3), Math.max(0, x + 3 - width)].filter((l) => l + width <= W + 0.5);
    if (!anchors.length) anchors.push(Math.max(0, W - width));
    // first pass also keeps clear of the leaders still to come; second pass only of placed ones
    const covers = (l: number) => xs.slice(i + 1).some((o) => o > l - 3 && o < l + width + 3);
    let best: { left: number; lane: number } | null = null;
    for (const soft of [true, false]) {
      for (let lane = 0; lane < lanes && !best; lane++)
        for (const l of anchors) if ((!soft || !covers(l)) && clear(l, l + width, lane, x)) { best = { left: l, lane }; break; }
      if (best) break;
    }
    const { left, lane } = best ?? { left: anchors[0], lane: lanes - 1 };
    placed.push({ left, lane, x, right: left + width });
    return { left, lane, x };
  });
}

export function Seismograph({ marks }: { marks: Mark[] }) {
  const [W, setW] = useState(640);
  const [phase, setPhase] = useState<'idle' | 'run' | 'labels' | 'done'>('idle');
  const root = useRef<HTMLElement>(null);
  const clipA = useRef<SVGRectElement>(null);
  const clipB = useRef<SVGRectElement>(null);
  const needle = useRef<SVGGElement>(null);
  const bracket = useRef<SVGPathElement>(null);
  const uid = `sg${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  /* track the real width so the drawing stays in CSS pixels */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const g = useMemo(() => {
    const xa = (n: number) => ((n - START) / (END + 1 - START)) * W;
    const xb = (n: number) => ((n - Z0 + 0.5) / ZOOM_DAYS) * W;
    const dwA = W / (END + 1 - START), dwB = W / ZOOM_DAYS;

    // (a) bins of ≥ 4 px so wiggles never overlap on a narrow screen
    const per = Math.max(1, Math.ceil(4 / dwA));
    const bins = new Map<number, number>();
    for (const [d, c] of COMBINED) if (d >= START && d <= END) {
      const b = Math.floor((d - START) / per);
      bins.set(b, (bins.get(b) ?? 0) + c);
    }
    const ptsA = [...bins.entries()].map(([b, c]) => ({ x: xa(START + b * per + per / 2), c }));
    const maxA = Math.max(1, ...ptsA.map((p) => p.c));
    const yA = crisp(A_TOP + A_H / 2);
    const traceA = trace(ptsA, maxA, yA, A_H / 2 - 3, Math.min(per * dwA * 0.4, 4), 0, W);

    // (b) one wiggle per day
    const inZoom = COMBINED.filter(([d]) => d >= Z0 && d <= END);
    const maxB = Math.max(1, ...inZoom.map(([, c]) => c));

    // labels: zoomed bursts in (b); anything older gets a label on (a)
    const bursts = DATA.repos.map((r) => {
      const days = r.days.map(([d, c]) => [dayNum(d), c] as const);
      const zoomed = days.filter(([d]) => d >= Z0);
      const older = days.filter(([d]) => d >= START && d < Z0);
      return { r, zoomed, older, zc: zoomed.reduce((s, [, c]) => s + c, 0), oc: older.reduce((s, [, c]) => s + c, 0) };
    });
    const ampB = (c: number) => (B_H / 2 - 4) * Math.sqrt(c / maxB);
    const ampA = (c: number) => (A_H / 2 - 3) * Math.sqrt(c / maxA);
    const bItems = bursts.filter((b) => b.zc > 0).map((b) => {
      const d0 = b.zoomed[0][0], d1 = b.zoomed[b.zoomed.length - 1][0];
      const count = b.zc === b.r.total ? `${b.zc}` : `${b.zc} of ${b.r.total}`;
      const busiest = b.zoomed.reduce((m, e) => (e[1] > m[1] ? e : m));
      const peak = ampB(inZoom.find(([d]) => d === busiest[0])?.[1] ?? 0);
      return { b, x: xb(busiest[0]), peak, count, width: (b.r.name.length + 1 + count.length) * CH, x0: xb(d0), x1: xb(d1) };
    }).sort((p, q) => p.x - q.x);
    const placedB = pack(bItems, W, 4);
    const lanesB = Math.max(1, ...placedB.map((p) => p.lane + 1));

    const aItems = bursts.filter((b) => b.oc > 0).map((b) => {
      const d0 = b.older[0][0], d1 = b.older[b.older.length - 1][0];
      const count = b.oc === b.r.total ? `${b.oc}` : `${b.oc} of ${b.r.total}`;
      const binsIn = [...bins.entries()].filter(([k]) => k >= Math.floor((d0 - START) / per) && k <= Math.floor((d1 - START) / per));
      const peak = ampA(Math.max(...binsIn.map(([, c]) => c)));
      const top = binsIn.reduce((m, e) => (e[1] > m[1] ? e : m)); // point at the busiest bin, not the gap between clusters
      return { b, x: xa(START + top[0] * per + per / 2), count, width: (b.r.name.length + 1 + count.length) * CH, peak };
    });

    // layout
    const yB0 = A_TOP + A_H + A_AXIS + GAP; // label block top in (b)
    const bTop = yB0 + lanesB * LBL_LANE + 4;
    const yB = crisp(bTop + B_H / 2);
    const traceB = trace(inZoom.map(([d, c]) => ({ x: xb(d), c })), maxB, yB, B_H / 2 - 4, Math.min(dwB * 0.4, 6), 0, W);
    const H = bTop + B_H + B_AXIS;

    // month axis for (a): a tick per month, labels thinned by room
    const ticksA: { x: number; label?: string }[] = [];
    let lastLabel = -Infinity;
    for (let y = 2025, m = 7; ; m++) {
      if (m === 12) { m = 0; y++; }
      const n = Math.floor(Date.UTC(y, m, 1) / DAY);
      if (n > END) break;
      const x = xa(n);
      const text = m === 0 ? `${y}` : (ticksA.length === 0 ? `${MON[m]} ${y}` : MON[m]);
      const fits = x - lastLabel >= 30 && x + text.length * CH <= W;
      ticksA.push({ x, label: fits || m === 0 ? text : undefined });
      if (fits || m === 0) lastLabel = x + text.length * CH;
    }
    // week axis for (b): Mondays
    const ticksB: { x: number; label?: string }[] = [];
    const firstMon = Z0 + ((4 - Z0 % 7 + 7) % 7); // day 0 (1 Jan 1970) was a Thursday
    const every = dwB * 7 >= 48 ? 1 : 2;
    for (let n = firstMon, i = 0; n <= END; n += 7, i++) {
      const label = fmtShort(n);
      const x = xb(n);
      ticksB.push({ x, label: i % every === 0 && x + label.length * CH <= W ? label : undefined });
    }

    // log marks on (a), and on (b) when they fall inside the window
    const markGeo = (x: (n: number) => number, lo: number, hi: number, top: number) => {
      const ends: number[] = Array(MARK_LANES).fill(-Infinity);
      return marks.flatMap((m) => {
        const s = partial(m.date, 'start');
        const e = m.end ? partial(m.end, 'end') : (m.date.length >= 10 ? s : partial(m.date, 'end'));
        if (e < lo || s > hi) return [];
        const x0 = x(Math.max(s, lo)), x1 = x(Math.min(e, hi) + (e > s ? 1 : 0));
        const range = x1 - x0 >= 3;
        let lane = ends.findIndex((v) => v + 3 <= x0);
        if (lane < 0) lane = MARK_LANES - 1;
        ends[lane] = range ? x1 : x0;
        return [{ label: m.label, range, x0: crisp(x0), x1: crisp(x1), y: top - 4 - lane * MARK_LANE }];
      });
    };

    const xw = crisp(xa(Z0));
    const yBr = A_TOP + A_H + A_AXIS + 6;
    const bracketD = `M${xw},${yBr - 5}V${yBr}H${W - 0.5}V${yBr - 5}M${xw},${yBr}L0.5,${yB0 - 2}M${W - 0.5},${yBr}L${W - 0.5},${yB0 - 2}`;

    return {
      W, H, yA, yB, bTop, traceA, traceB, ticksA, ticksB, bracketD,
      marksA: markGeo(xa, START, END, A_TOP), marksB: markGeo(xb, Z0, END, bTop),
      labelsB: bItems.map((it, i) => ({ ...it, ...placedB[i], top: yB0 + (lanesB - 1 - placedB[i].lane) * LBL_LANE })),
      labelsA: aItems.map((it) => ({ ...it, left: it.x + it.width - 3 > W ? Math.max(0, it.x + 3 - it.width) : Math.max(0, it.x - 3), top: A_TOP + 1 })),
      // splash points in reveal order: crossed during sweep (a) or sweep (b)
      splashes: [
        ...aItems.map((it) => ({ id: it.b.r.id, sweep: 'a' as const, f: it.x / W })),
        ...bItems.filter((it) => !aItems.some((a) => a.b.r.id === it.b.r.id)).map((it) => ({ id: it.b.r.id, sweep: 'b' as const, f: it.x0 / W })),
      ].slice(0, 5),
    };
  }, [W, marks]);

  /* the reveal: one rAF timeline, started on first intersection */
  const geo = useRef(g);
  useEffect(() => { geo.current = g; }, [g]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let raf = 0, started = false, finished = false;
    const setClip = (r: SVGRectElement | null, p: number) => { if (r) r.style.transform = `scaleX(${p})`; };
    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      for (const r of [clipA.current, clipB.current]) if (r) r.style.transform = '';
      if (bracket.current) bracket.current.style.strokeDashoffset = '';
      setPhase('done');
    };
    const out = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
    const run = () => {
      started = true;
      setPhase('run');
      const T_A = 1400, T_BR = 300, T_B = 800;
      const t0 = performance.now();
      const fired = new Set<string>();
      let lastFire = -Infinity;
      const queue: { id: string; f: number }[] = [];
      const frame = (now: number) => {
        if (finished) return;
        const t = now - t0;
        const pa = out(t / T_A), pbr = out((t - T_A) / T_BR), pb = out((t - T_A - T_BR) / T_B);
        setClip(clipA.current, pa);
        setClip(clipB.current, pb);
        if (bracket.current) bracket.current.style.strokeDashoffset = `${1 - pbr}`;
        const n = needle.current;
        if (n) {
          const inA = t < T_A, inB = t >= T_A + T_BR && t < T_A + T_BR + T_B;
          n.style.opacity = inA || inB ? '1' : '0';
          const G = geo.current;
          n.style.transform = `translate(${(inA ? pa : pb) * G.W}px, ${inA ? 0 : G.yB - G.yA}px)`;
        }
        // splashes: queued as the pen crosses, released ≥ 600 ms apart
        for (const s of geo.current.splashes) {
          if (fired.has(s.id)) continue;
          if ((s.sweep === 'a' && pa >= s.f && t < T_A + 1) || (s.sweep === 'b' && t >= T_A + T_BR && pb >= s.f)) {
            fired.add(s.id);
            queue.push(s);
          }
        }
        if (queue.length && now - lastFire >= 600) { splashAt(queue.shift()!.f); lastFire = now; }
        if (t >= T_A + T_BR + T_B) setPhase((p) => (p === 'run' ? 'labels' : p));
        if (t >= T_A + T_BR + T_B + 900 && !queue.length) { finish(); return; }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || started || finished) return;
      io.disconnect();
      if (reducedMotion()) finish(); else run();
    }, { threshold: 0.4 });
    io.observe(el);
    const onMotion = () => { if (reducedMotion()) finish(); };
    window.addEventListener(MOTION_CHANGE, onMotion);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener(MOTION_CHANGE, onMotion);
    };
  }, []);

  return (
    <figure className="sg" data-phase={phase} ref={root}>
      <noscript><style>{'.sg .sg-clip{transform:none!important}.sg .sg-lbl,.sg .sg-lead,.sg .sg-bracket{opacity:1!important;stroke-dashoffset:0!important}'}</style></noscript>
      <div className="sg-plot" style={{ height: g.H }}>
        <svg className="sg-svg" role="img" aria-labelledby={`${uid}-t`} width={W} height={g.H} viewBox={`0 0 ${W} ${g.H}`}>
          <title id={`${uid}-t`}>{TITLE}</title>
          <defs>
            <clipPath id={`${uid}-a`}><rect ref={clipA} className="sg-clip" x={0} y={0} width={W} height={A_TOP + A_H + A_AXIS} /></clipPath>
            <clipPath id={`${uid}-b`}><rect ref={clipB} className="sg-clip" x={0} y={g.bTop - 2} width={W} height={B_H + B_AXIS + 2} /></clipPath>
          </defs>

          {/* (a) full record */}
          <line className="sg-base" x1={0} x2={W} y1={g.yA} y2={g.yA} />
          <g clipPath={`url(#${uid}-a)`}>
            {g.marksA.map((m, i) => m.range
              ? <path key={i} className="sg-mark" d={`M${m.x0},${m.y + 2}V${m.y}H${m.x1}V${m.y + 2}`}><title>{m.label}</title></path>
              : <path key={i} className="sg-mark" d={`M${m.x0},${m.y - 2}V${m.y + 3}`}><title>{m.label}</title></path>)}
            <path className="sg-trace" d={g.traceA} />
            {g.ticksA.map((t, i) => (
              <g key={i}>
                <line className="sg-tick" x1={crisp(t.x)} x2={crisp(t.x)} y1={A_TOP + A_H + 1} y2={A_TOP + A_H + (t.label ? 6 : 4)} />
                {t.label && <text className="sg-ax" x={crisp(t.x) + 3} y={A_TOP + A_H + 14}>{t.label}</text>}
              </g>
            ))}
          </g>

          {/* bracket from the last 56 days of (a) down to (b) */}
          <path ref={bracket} className="sg-bracket" d={g.bracketD} pathLength={1} />

          {/* (b) magnified */}
          <line className="sg-base" x1={0} x2={W} y1={g.yB} y2={g.yB} />
          <g clipPath={`url(#${uid}-b)`}>
            {g.marksB.map((m, i) => m.range
              ? <path key={i} className="sg-mark" d={`M${m.x0},${m.y + 2}V${m.y}H${m.x1}V${m.y + 2}`}><title>{m.label}</title></path>
              : <path key={i} className="sg-mark" d={`M${m.x0},${m.y - 2}V${m.y + 3}`}><title>{m.label}</title></path>)}
            <path className="sg-trace" d={g.traceB} />
            {g.ticksB.map((t, i) => (
              <g key={i}>
                <line className="sg-tick" x1={crisp(t.x)} x2={crisp(t.x)} y1={g.bTop + B_H + 1} y2={g.bTop + B_H + (t.label ? 6 : 4)} />
                {t.label && <text className="sg-ax" x={crisp(t.x) + 3} y={g.bTop + B_H + 15}>{t.label}</text>}
              </g>
            ))}
          </g>
          {/* leaders from each label down to its burst */}
          {g.labelsB.map((l, i) => (
            <path key={l.b.r.id} className="sg-lead" style={{ ['--i' as string]: i }}
              d={`M${crisp(l.x)},${l.top + LBL_LANE - 3}V${r1(g.yB - l.peak - 3)}M${crisp(l.x0)},${r1(g.yB + B_H / 2 - 6)}H${crisp(l.x1)}`} />
          ))}
          {g.labelsA.map((l, i) => (
            <path key={l.b.r.id} className="sg-lead" style={{ ['--i' as string]: i }} d={`M${crisp(l.x)},${l.top + LBL_LANE - 1}V${r1(g.yA - l.peak - 3)}`} />
          ))}

          {/* the pen */}
          <g ref={needle} className="sg-needle" aria-hidden="true">
            <line x1={0.5} x2={0.5} y1={A_TOP - 2} y2={A_TOP + A_H + 2} />
            <circle cx={0.5} cy={g.yA} r={2} />
          </g>
        </svg>

        {/* repo labels: real links over the drawing */}
        <ul className="sg-labels">
          {[...g.labelsA.map((l) => ({ ...l, key: `a-${l.b.r.id}` })), ...g.labelsB.map((l) => ({ ...l, key: `b-${l.b.r.id}` }))].map((l, i) => (
            <li key={l.key} className="sg-lbl" style={{ left: l.left, top: l.top, ['--i' as string]: i }}>
              <Link href={l.b.r.href}>{l.b.r.name}</Link> <span className="sg-n">{l.count}</span>
            </li>
          ))}
        </ul>
      </div>

      <figcaption className="sg-cap mono">
        <span>Public commits per day, {fmtShort(START)} {isoOf(START).slice(0, 4)} to {fmtShort(END)} {DATA.snapshot.slice(0, 4)}; below, the last {ZOOM_DAYS} days.</span>{' '}
        <span>Amplitude ∝ √commits. Source: {DATA.source}.</span>
      </figcaption>

      <details className="sg-data">
        <summary className="mono">Data</summary>
        <table>
          <caption className="mono">As of {fmtLong(DATA.snapshot)}</caption>
          <thead><tr><th scope="col">Repository</th><th scope="col">First</th><th scope="col">Last</th><th scope="col" className="num">Commits</th></tr></thead>
          <tbody>
            {DATA.repos.map((r) => (
              <tr key={r.id}>
                <th scope="row"><a href={r.url}>{r.name}</a>{r.stale && <span className="sg-n"> (stale)</span>}</th>
                <td>{r.first}</td><td>{r.last}</td><td className="num">{r.total}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th scope="row">All</th><td>{FIRST}</td><td>{DATA.repos.reduce((l, r) => (r.last > l ? r.last : l), FIRST)}</td><td className="num">{TOTAL}</td></tr></tfoot>
        </table>
      </details>
    </figure>
  );
}
