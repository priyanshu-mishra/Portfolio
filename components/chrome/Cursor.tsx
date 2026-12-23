'use client';
/**
 * Custom cursor, drawn as one fixed inline SVG layer.
 *
 * A 6 px dot tracks the pointer exactly; a 34 px hairline ring follows on a critically damped
 * spring. Everything else is a morph of SVG attributes driven by one rAF loop that sleeps when
 * nothing is moving. No React state per frame: React renders the markup once, the loop writes
 * attributes and transforms straight to the DOM (and only when a value actually changed).
 *
 * States: link hover (ring grows; optional data-cursor label; arrow on Work rows), text (I-beam
 * sized to the line height), selecting (I-beam + accent brackets), globe drag (ring + rotating
 * N/E/S/W ticks), globe pin hover (accent crosshair), scrolling (ring stretches with scroll
 * velocity + direction chevron), pressed (ring contracts + one ripple), out of window (hidden).
 *
 * Only enabled for (hover: hover) and (pointer: fine). Under reduced motion it stays, but snaps:
 * no springs, no stretch, no ripples. While a modal <dialog> is open the native cursor returns
 * (see cursor.css), since the top layer would cover this one.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { MOTION_CHANGE, reducedMotion } from '@/lib/prefs';
import './cursor.css';

const FINE = '(hover: hover) and (pointer: fine)';
const REDUCE = '(prefers-reduced-motion: reduce)';
const subscribeFine = (cb: () => void) => {
  const m = window.matchMedia(FINE);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
const getFine = () => window.matchMedia(FINE).matches;
const getFineServer = () => false;

const INTERACTIVE = 'a, button, [role="button"], .row, .chip, .placebtn, .thread, .tab, summary, label, select, '
  + 'input[type="range"], input[type="checkbox"], input[type="radio"], input[type="button"], input[type="submit"], input[type="reset"], [data-cursor]';
const TEXTUAL = 'p, li, h1, h2, h3, td, textarea, input, [contenteditable]:not([contenteditable="false"])';
const WORK = '#work .row, a[href^="/work/"]';

const RING = 17; // 34 px ring
const HOVER = 28; // 56 px ring
const SETTLE = 140; // ms after the last scroll/wheel event
const TAU = 0.055; // s; exponential morph, ~98 % in 220 ms
const OMEGA = 40; // critically damped ring spring, ~0.12 s settle
const RIPPLE_MS = 450;

export function Cursor() {
  const enabled = useSyncExternalStore(subscribeFine, getFine, getFineServer);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!enabled || !svg) return;
    return mount(svg);
  }, [enabled]);

  if (!enabled) return null;
  return (
    <svg ref={svgRef} className="cursor-layer" aria-hidden="true" focusable="false">
      <g data-k="root" opacity="0">
        <circle data-k="rip0" className="cur-line" r="0" opacity="0" />
        <circle data-k="rip1" className="cur-line" r="0" opacity="0" />
        <circle data-k="rip2" className="cur-line" r="0" opacity="0" />
        <g data-k="ring">
          <g data-k="stretch">
            <circle data-k="ringBg" className="cur-bg" r={RING} opacity="0" />
            <circle data-k="ringC" className="cur-line cur-ring" r={RING} />
          </g>
          <g data-k="ticks" opacity="0">
            <path className="cur-line" d="M-4 -24 L0 -28 L4 -24 M24 -4 L28 0 L24 4 M-4 24 L0 28 L4 24 M-24 -4 L-28 0 L-24 4" />
          </g>
          <g data-k="cross" opacity="0">
            <path className="cur-acc" d="M0 -24 V-10 M0 10 V24 M10 0 H24 M-24 0 H-10" />
            <circle className="cur-acc-fill" r="1.5" />
          </g>
          <path data-k="arrow" className="cur-line" d="M-4.5 4.5 L4.5 -4.5 M-1.5 -4.5 H4.5 V1.5" opacity="0" />
          <text data-k="label" className="cur-label" textAnchor="middle" dominantBaseline="central" opacity="0" />
          <path data-k="chev" className="cur-line" d="M-3.5 -1.75 L0 1.75 L3.5 -1.75" opacity="0" />
        </g>
        <g data-k="dot">
          <circle data-k="dotC" className="cur-fill" r="3" />
          <path data-k="caret" className="cur-line" opacity="0" />
          <path data-k="brk" className="cur-acc" opacity="0" />
        </g>
      </g>
    </svg>
  );
}

type Ch = 'vis' | 'ringR' | 'ringO' | 'dotO' | 'caretO' | 'caretH' | 'brkO' | 'arrowO' | 'labelO' | 'ticksO' | 'crossO' | 'chevO' | 'stretch' | 'ang';
const CHANNELS: Ch[] = ['vis', 'ringR', 'ringO', 'dotO', 'caretO', 'caretH', 'brkO', 'arrowO', 'labelO', 'ticksO', 'crossO', 'chevO', 'stretch', 'ang'];

function mount(svg: SVGSVGElement) {
  const q = <T extends SVGElement>(k: string) => svg.querySelector(`[data-k="${k}"]`) as T;
  const el = {
    root: q<SVGGElement>('root'), ring: q<SVGGElement>('ring'), stretch: q<SVGGElement>('stretch'), ringC: q<SVGCircleElement>('ringC'), ringBg: q<SVGCircleElement>('ringBg'),
    ticks: q<SVGGElement>('ticks'), cross: q<SVGGElement>('cross'), arrow: q<SVGPathElement>('arrow'), label: q<SVGTextElement>('label'),
    chev: q<SVGPathElement>('chev'), dot: q<SVGGElement>('dot'), dotC: q<SVGCircleElement>('dotC'), caret: q<SVGPathElement>('caret'),
    brk: q<SVGPathElement>('brk'),
  };
  const rips = [0, 1, 2].map((i) => ({ c: q<SVGCircleElement>(`rip${i}`), t0: -1, x: 0, y: 0, r0: RING }));
  const html = document.documentElement;
  const body = document.body;
  const mqReduce = window.matchMedia(REDUCE);
  let reduced = reducedMotion();

  // writes only when the serialised value changed
  const cache = new Map<string, string>();
  const attr = (node: Element, key: string, name: string, v: string) => {
    const k = key + name;
    if (cache.get(k) !== v) { cache.set(k, v); node.setAttribute(name, v); }
  };
  const move = (node: SVGGElement, key: string, x: number, y: number) => {
    const v = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
    if (cache.get(key) !== v) { cache.set(key, v); node.style.transform = v; }
  };
  const f = (n: number) => (Math.abs(n) < 1e-4 ? '0' : n.toFixed(3));

  // pointer + ring spring
  let px = -100, py = -100, seen = false, inside = true, touch = false;
  let rx = px, ry = py, vx = 0, vy = 0;
  // what is under the pointer
  let lastTarget: EventTarget | null = null;
  let kind: 'none' | 'link' | 'text' = 'none', label = '', work = false, lineH = 20, labelW = 0;
  // buttons + selection
  let down = false, moved = false, downX = 0, downY = 0, downOnText = false, selNonEmpty = false;
  let press = 1, pressV = 0;
  // globe
  let dragging = body.classList.contains('dragging'), pinHover = body.classList.contains('pin-hover');
  let lastMX = 0, lastMY = 0, angTarget = 0;
  // scroll
  let lastScrollT = -1e9, lastScrollEvt = 0, scrollRaw = 0, scrollVel = 0, axisY = true, dir = 1, wasScrolling = false;
  let lastSX = window.scrollX, lastSY = window.scrollY;

  const A = Object.fromEntries(CHANNELS.map((c) => [c, 0])) as Record<Ch, number>;
  const T = { ...A };
  A.ringR = RING; A.caretH = 20; A.dotO = 1; A.ringO = 1;

  function classify(t: EventTarget | null) {
    if (t === lastTarget) return;
    lastTarget = t;
    const node = t instanceof Element ? t : null;
    const link = node?.closest(INTERACTIVE);
    if (node && link) {
      kind = 'link';
      work = !!node.closest(WORK);
      const next = (node.closest('[data-cursor]')?.getAttribute('data-cursor') ?? '').trim();
      if (next !== label) {
        label = next;
        el.label.textContent = label;
        labelW = label ? el.label.getComputedTextLength() : 0;
      }
      return;
    }
    const tx = node?.closest(TEXTUAL);
    if (tx) {
      kind = 'text';
      const cs = getComputedStyle(tx);
      let lh = parseFloat(cs.lineHeight);
      if (!Number.isFinite(lh)) lh = parseFloat(cs.fontSize) * 1.2;
      lineH = Math.min(64, Math.max(16, lh || 20));
      return;
    }
    kind = 'none';
  }

  function targets(now: number) {
    const scrolling = now - lastScrollT < SETTLE;
    const selecting = down && (selNonEmpty || (downOnText && moved));
    const mode = dragging ? 'drag' : pinHover ? 'pin' : selecting ? 'select' : kind === 'link' ? 'link' : kind === 'text' && !scrolling ? 'text' : 'idle';
    const caret = mode === 'text' || mode === 'select';
    T.vis = seen && inside && !touch ? 1 : 0;
    T.ringR = mode === 'link' ? Math.max(HOVER, labelW / 2 + 10) : caret ? 6 : mode === 'drag' ? 20 : RING;
    T.ringO = caret ? 0 : 1;
    T.dotO = mode === 'idle' ? 1 : 0;
    T.caretO = caret ? 1 : 0;
    T.caretH = lineH;
    T.brkO = mode === 'select' ? 1 : 0;
    T.arrowO = mode === 'link' && work && !label ? 1 : 0;
    T.labelO = mode === 'link' && label ? 1 : 0;
    T.ticksO = mode === 'drag' ? 1 : 0;
    T.crossO = mode === 'pin' ? 1 : 0;
    T.chevO = scrolling && (mode === 'idle' || (mode === 'link' && !label && !work)) ? 1 : 0;
    T.stretch = scrolling && !reduced ? Math.min(1, Math.abs(scrollVel) / 2.5) : 0;
    T.ang = angTarget;
    if (mode === 'pin') svg.dataset.acc = ''; else delete svg.dataset.acc;
    return scrolling;
  }

  function step(now: number, dt: number) {
    const scrolling = targets(now);
    let busy = scrolling || down;

    // scroll velocity: smoothed toward the raw rate while scrolling, toward 0 after
    if (!scrolling) scrollRaw = 0;
    scrollVel += (scrollRaw - scrollVel) * (1 - Math.exp(-dt / 0.08));
    if (wasScrolling && !scrolling && seen) {
      // content moved under a still pointer: hit-test once now that it has settled
      classify(document.elementFromPoint(px, py));
      targets(now);
    }
    wasScrolling = scrolling;

    // morphs
    const k = reduced ? 1 : 1 - Math.exp(-dt / TAU);
    for (const c of CHANNELS) {
      const d = T[c] - A[c];
      const eps = c === 'ringR' || c === 'caretH' || c === 'ang' ? 0.05 : 0.002;
      if (Math.abs(d) > eps) { A[c] += d * k; busy = true; } else A[c] = T[c];
    }

    // ring position: closed-form critically damped spring
    if (reduced) { rx = px; ry = py; vx = vy = 0; } else {
      const e = Math.exp(-OMEGA * dt);
      const ex = rx - px, ey = ry - py;
      const bx = vx + OMEGA * ex, by = vy + OMEGA * ey;
      rx = px + (ex + bx * dt) * e; ry = py + (ey + by * dt) * e;
      vx = (vx - OMEGA * bx * dt) * e; vy = (vy - OMEGA * by * dt) * e;
      if (Math.abs(rx - px) + Math.abs(ry - py) > 0.05 || Math.abs(vx) + Math.abs(vy) > 1) busy = true; else { rx = px; ry = py; vx = vy = 0; }
    }

    // press: quick underdamped spring to 0.8 while down, back to 1 on release
    const pt = down ? 0.8 : 1;
    if (reduced) { press = pt; pressV = 0; } else {
      for (let s = dt; s > 0; s -= 0.004) {
        const h = Math.min(0.004, s);
        pressV += (900 * (pt - press) - 2 * 0.5 * 30 * pressV) * h;
        press += pressV * h;
      }
      if (Math.abs(press - pt) > 0.001 || Math.abs(pressV) > 0.01) busy = true; else { press = pt; pressV = 0; }
    }

    for (const r of rips) {
      if (r.t0 < 0) continue;
      const p = Math.max(0, (now - r.t0) / RIPPLE_MS); // a click can be stamped just after its frame began
      if (p >= 1) { r.t0 = -1; attr(r.c, r.c.dataset.k!, 'opacity', '0'); continue; }
      busy = true;
      const ease = 1 - (1 - p) ** 3;
      attr(r.c, r.c.dataset.k!, 'transform', `translate(${r.x.toFixed(1)} ${r.y.toFixed(1)})`);
      attr(r.c, r.c.dataset.k!, 'r', f(r.r0 + 26 * ease));
      attr(r.c, r.c.dataset.k!, 'opacity', f(0.5 * (1 - p)));
    }
    return busy;
  }

  function render() {
    attr(el.root, 'root', 'opacity', f(A.vis));
    move(el.dot, 'dotT', px, py);
    move(el.ring, 'ringT', rx, ry);

    attr(el.ringC, 'ringC', 'r', f(A.ringR));
    attr(el.ringC, 'ringC', 'opacity', f(A.ringO));
    // a quiet --bg disc so a label or arrow stays legible over body text
    attr(el.ringBg, 'ringBg', 'r', f(A.ringR));
    attr(el.ringBg, 'ringBg', 'opacity', f(0.92 * Math.max(A.labelO, A.arrowO)));
    const s = A.stretch;
    const rot = axisY ? 0 : 90;
    attr(el.stretch, 'stretch', 'transform', `rotate(${rot}) scale(${f(press * (1 - 0.25 * s))} ${f(press * (1 + 0.8 * s))})`);

    attr(el.ticks, 'ticks', 'opacity', f(A.ticksO));
    attr(el.ticks, 'ticks', 'transform', `rotate(${A.ang.toFixed(1)}) scale(${f(press)})`);
    attr(el.cross, 'cross', 'opacity', f(A.crossO));
    attr(el.cross, 'cross', 'transform', `scale(${f(press * (0.85 + 0.15 * A.crossO))})`);
    attr(el.arrow, 'arrow', 'opacity', f(A.arrowO));
    attr(el.arrow, 'arrow', 'transform', `translate(${f(-3 * (1 - A.arrowO))} ${f(3 * (1 - A.arrowO))})`);
    attr(el.label, 'label', 'opacity', f(A.labelO));
    attr(el.chev, 'chev', 'opacity', f(A.chevO));
    const chevRot = axisY ? (dir > 0 ? 0 : 180) : (dir > 0 ? -90 : 90);
    attr(el.chev, 'chev', 'transform', `rotate(${chevRot}) translate(0 9)`);

    attr(el.dotC, 'dotC', 'opacity', f(A.dotO));
    attr(el.dotC, 'dotC', 'r', f(3 * A.dotO));
    const h = A.caretH * (0.4 + 0.6 * A.caretO) / 2;
    attr(el.caret, 'caret', 'opacity', f(A.caretO));
    attr(el.caret, 'caret', 'd', `M0 ${f(-h)} V${f(h)} M-3 ${f(-h)} H3 M-3 ${f(h)} H3`);
    const bh = h + 2, bw = 6 + 2 * A.brkO;
    attr(el.brk, 'brk', 'opacity', f(A.brkO));
    attr(el.brk, 'brk', 'd', `M${f(-bw + 3)} ${f(-bh)} H${f(-bw)} V${f(bh)} H${f(-bw + 3)} M${f(bw - 3)} ${f(-bh)} H${f(bw)} V${f(bh)} H${f(bw - 3)}`);
  }

  let raf = 0, lastT = 0;
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    const busy = step(now, dt);
    render();
    if (busy) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } };

  // --- events -------------------------------------------------------------
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') { if (!touch) { touch = true; wake(); } return; }
    touch = false;
    inside = true;
    px = e.clientX; py = e.clientY;
    if (!seen) { seen = true; rx = px; ry = py; html.classList.add('has-cursor'); }
    classify(e.target);
    if (down && !moved && Math.hypot(px - downX, py - downY) > 4) moved = true;
    if (dragging) {
      const dx = px - lastMX, dy = py - lastMY;
      if (dx * dx + dy * dy > 4) {
        const a = Math.atan2(dy, dx) * 180 / Math.PI;
        angTarget += ((a - angTarget) % 360 + 540) % 360 - 180; // shortest way round
      }
    }
    lastMX = px; lastMY = py;
    wake();
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    onMove(e);
    down = true; moved = false; downX = px; downY = py; downOnText = kind === 'text';
    if (!reduced) {
      const r = rips.find((x) => x.t0 < 0) ?? rips[0];
      r.t0 = performance.now(); r.x = rx; r.y = ry; r.r0 = A.ringR * press;
    }
    wake();
  };
  const onUp = () => { down = false; moved = false; wake(); };
  const onSelection = () => {
    const sel = document.getSelection();
    const next = !!sel && !sel.isCollapsed;
    if (next !== selNonEmpty) { selNonEmpty = next; wake(); }
  };
  const onScroll = () => {
    const now = performance.now();
    const dx = window.scrollX - lastSX, dy = window.scrollY - lastSY;
    lastSX = window.scrollX; lastSY = window.scrollY;
    if (dx === 0 && dy === 0) return;
    const dts = Math.max(8, now - lastScrollEvt);
    lastScrollEvt = now;
    axisY = Math.abs(dy) >= Math.abs(dx);
    const d = axisY ? dy : dx;
    dir = d >= 0 ? 1 : -1;
    scrollRaw = d / dts;
    lastScrollT = now;
    wake();
  };
  const onWheel = (e: WheelEvent) => {
    if (e.deltaX === 0 && e.deltaY === 0) return;
    lastScrollT = performance.now();
    if (scrollRaw === 0) { // page did not move (at an end, or an inner scroller): still show the direction
      axisY = Math.abs(e.deltaY) >= Math.abs(e.deltaX);
      dir = (axisY ? e.deltaY : e.deltaX) >= 0 ? 1 : -1;
    }
    wake();
  };
  const onLeave = () => { inside = false; wake(); };
  const onEnter = () => { inside = true; wake(); };
  const onMotion = () => { reduced = reducedMotion(); wake(); };

  const mo = new MutationObserver(() => {
    const d = body.classList.contains('dragging'), p = body.classList.contains('pin-hover');
    if (d !== dragging || p !== pinHover) {
      if (d && !dragging) angTarget = A.ang;
      dragging = d; pinHover = p; wake();
    }
  });
  mo.observe(body, { attributes: true, attributeFilter: ['class'] });

  const passive = { passive: true } as const;
  window.addEventListener('pointermove', onMove, passive);
  window.addEventListener('pointerdown', onDown, passive);
  window.addEventListener('pointerup', onUp, passive);
  window.addEventListener('pointercancel', onUp, passive);
  window.addEventListener('blur', onUp);
  window.addEventListener('scroll', onScroll, passive);
  window.addEventListener('wheel', onWheel, passive);
  window.addEventListener(MOTION_CHANGE, onMotion);
  document.addEventListener('selectionchange', onSelection);
  html.addEventListener('mouseleave', onLeave);
  html.addEventListener('mouseenter', onEnter);
  mqReduce.addEventListener('change', onMotion);
  render();

  return () => {
    cancelAnimationFrame(raf);
    mo.disconnect();
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    window.removeEventListener('blur', onUp);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener(MOTION_CHANGE, onMotion);
    document.removeEventListener('selectionchange', onSelection);
    html.removeEventListener('mouseleave', onLeave);
    html.removeEventListener('mouseenter', onEnter);
    mqReduce.removeEventListener('change', onMotion);
    html.classList.remove('has-cursor');
    delete svg.dataset.acc;
  };
}
