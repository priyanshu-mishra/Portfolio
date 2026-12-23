/** The room outside React: the loop, the hand, the keys. Tells the page only when something changes. */
import { reducedMotion } from '@/lib/prefs';
import { Sky as Sound } from './audio';
import { CHARTS } from './charts';
import { EVERY, INK, apply, fabric, frame, orrery, paperGrain, poster, probe, speedColour, toScreen, toWorld, trail, type Trail, type View } from './draw';
import { DT, Flight, fuel, place, type Aim, type Burn, type Chart } from './sim';
import { DEFAULT_SKY, MOST, decode, encode, skyChart, tidy, type Sky } from './sky';

export type Phase = 'aim' | 'fly' | 'crashed' | 'lost' | 'spent' | 'arrived';
export interface Ui {
  at: number; name: string; line: string; phase: Phase; demo: boolean; burned: boolean;
  said: string; solved: Record<number, [number, number]>; sound: boolean; sky: boolean; print: HTMLCanvasElement | null;
}

const RATE = 3.2, TAU = Math.PI * 2, DEMO = 4, SEAL = 6, KEY = 'slingshot:solved';
const SPARKS = 90;

function load(): Record<number, [number, number]> {
  const out: Record<number, [number, number]> = {};
  try {
    for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>)) {
      if (CHARTS[Number(k)] && Array.isArray(v) && v.length === 2 && v.every((n) => Number.isFinite(n))) out[Number(k)] = [v[0], v[1]];
    }
  } catch { /* private mode or an old shape */ }
  return out;
}

export const sealed = (solved: Ui['solved']) => Object.keys(solved).filter((k) => Number(k) < 12).length < SEAL;

export function start(canvas: HTMLCanvasElement, readout: HTMLElement, fonts: { display: string; text: string }, tell: (u: Ui) => void) {
  const g = canvas.getContext('2d')!;
  let w = 1, h = 1, dpr = 1, raf = 0, last = 0, acc = 0, spin = 0, dirty = false;
  let at = 0, sky: Sky | null = null, chart: Chart = CHARTS[0];
  let view: View = frame(chart, 1, 1, 0, 0);
  let phase: Phase = 'aim', demo = false, flight: Flight | null = null, shown = 0, since = 0;
  const aim: Aim = { a: -0.4, p: 0.55 };
  let burn: Burn | undefined, path: Trail = [], ghost: Trail = [], ghosts: number[][] = [];
  let pulling: { sx: number; sy: number; x: number; y: number; id: number } | null = null, keyed = false;
  let twang = 1, shake = 0, far = 0, flash = 0, hurry = false, holdKey = false, cursor = 0;
  let selected = -1, grab: { id: number; what: number } | null = null;
  const touches = new Map<number, [number, number]>(); let pinch = 0;
  let sound: Sound | null = null, soundOff = false, said = '', print: HTMLCanvasElement | null = null, prints = 0;
  const solved = load();
  const sparks = new Float32Array(SPARKS * 4); let burst = 0, burstAt = [0, 0];
  const pos = new Float64Array(64);
  let pattern: CanvasPattern | null = null;

  const emit = () => tell({ at: sky ? -1 : at, name: chart.name, line: chart.line, phase, demo, burned: !!burn, said, solved: { ...solved }, sound: !!sound && !soundOff, sky: !!sky, print });
  const say = (s: string) => { said = s; emit(); };
  const still = () => reducedMotion();
  const poke = () => { dirty = true; if (still()) { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); } };

  const fit = () => {
    const narrow = w < 700;
    view = frame(chart, w, h, narrow ? 150 : 60, narrow ? 200 : 124);
  };

  // ---------- flights ----------
  const preview = () => {
    const f = new Flight({ ...chart, rings: [] }, aim), n = Math.round(chart.ghost / DT);
    ghost = [f.x, f.y, f.speed];
    for (let i = 1; i <= n && f.advance() === 'flying'; i++) if (i % 8 === 0) ghost.push(f.x, f.y, f.speed);
    poke();
  };

  const ready = () => {
    if (flight && path.length > 30 && phase !== 'arrived' && !demo) { ghosts.push(path); if (ghosts.length > 3) ghosts.shift(); }
    flight = null; phase = 'aim'; path = []; burn = undefined; print = null; prints++; hurry = holdKey = false;
    sound?.hush(); preview(); emit();
  };

  const record = (f: Flight) => path.push(f.x, f.y, f.speed);

  const launch = () => {
    if (phase !== 'aim') return;
    flight = new Flight(chart, aim); phase = 'fly'; path = []; record(flight); acc = 0; twang = 0; cursor = 0;
    if (!demo) sound?.twang(aim.p);
    said = 'Away.';
    if (still()) finishNow(); else emit();
    poke();
  };

  const run = (steps: number) => {
    const f = flight!;
    for (let i = 0; i < steps && f.end === 'flying'; i++) {
      if (burn && f.step === burn.step) f.burn(burn.a);
      const ring = f.ring;
      f.advance();
      if (f.ring > ring && f.end === 'flying' && !demo) { sound?.tick(); said = `Ring ${f.ring} of ${chart.rings.length}.`; emit(); }
      if (f.step % EVERY === 0 || f.end !== 'flying') record(f);
    }
  };

  const finishNow = () => { run(Infinity); finish(); };

  const finish = () => {
    const f = flight!;
    phase = f.end as Phase; since = 0; shown = f.t; sound?.hush(); hurry = holdKey = false;
    if (phase === 'crashed') {
      shake = still() ? 0 : 1; burst = still() ? 0 : 1; burstAt = [f.x, f.y];
      for (let i = 0; i < SPARKS; i++) {
        const a = Math.random() * TAU, v = 12 + Math.random() * 90;
        sparks.set([f.x, f.y, Math.cos(a) * v, Math.sin(a) * v], i * 4);
      }
      if (!demo) sound?.thud();
      say(`It hit ${f.hit < 0 ? (chart.mu > 500000 ? 'the sun' : 'home') : 'a planet'} on day ${f.t.toFixed(0)}. Pull again.`);
    } else if (phase === 'lost') { far = Math.hypot(f.x, f.y); say('Gone into the dark. Pull again.'); }
    else if (phase === 'spent') say(`Still wandering after ${chart.T} days. Pull again.`);
    else if (phase === 'arrived') {
      flash = still() ? 0 : 1;
      if (demo) { emit(); return; }
      sound?.arrive();
      const used = fuel(aim, !!burn), days = f.t;
      if (!sky) {
        const old = solved[at];
        if (!old || used < old[0] || (used === old[0] && days < old[1])) solved[at] = [used, Math.round(days * 10) / 10];
        try { localStorage.setItem(KEY, JSON.stringify(solved)); } catch { /* private mode */ }
      }
      say(`Arrived after ${days.toFixed(1)} days on ${used}% fuel. Printing it.`);
      const mine = prints;
      void Promise.all([document.fonts.load(`700 100px ${fonts.display}`), document.fonts.load(`500 60px ${fonts.text}`)]).then(() => {
        setTimeout(() => {
          if (mine !== prints) return;
          let top = 0; for (let i = 2; i < path.length; i += 3) top = Math.max(top, path[i]);
          print = poster({ chart, trail: path, steps: f.step, number: sky ? 'My own sky' : `Chart ${at + 1}`, fuel: used, days, top, ...fonts });
          emit();
        }, still() ? 0 : 750);
      });
    }
  };

  const hashNow = () => window.history.replaceState(null, '', sky ? `#${encode(sky)}` : `#c=${at + 1}`);

  const goChart = (i: number, write = true) => {
    if (i === 12 && sealed(solved)) { say(`The last chart opens when ${SEAL} are solved.`); return; }
    sky = null; at = i; chart = CHARTS[i]; demo = false; flight = null; path = []; ghosts = []; shown = 0; selected = -1;
    const [x, y] = chart.from; aim.a = Math.atan2(-y, -x) - 0.5; aim.p = 0.55; keyed = false;
    fit(); said = `Chart ${i + 1}, ${chart.name}. ${chart.line}`; ready(); if (write) hashNow();
  };

  const goSky = (s: Sky, write = true) => {
    const fresh = !sky;
    sky = s; chart = skyChart(s); demo = false;
    if (fresh) { flight = null; path = []; ghosts = []; shown = 0; aim.a = -0.5; aim.p = 0.6; }
    fit(); if (write) hashNow();
    said = fresh ? 'Your own sky. Drag planets, then pull back and let go.' : said;
    if (phase !== 'aim') ready(); else { preview(); emit(); }
  };

  /** Changing the sky mid-flight starts the throw again. */
  const edit = (s: Sky) => { goSky(s); };
  const weigh = (i: number, k: number) => {
    if (!sky || !sky.planets[i]) return;
    selected = i; edit({ ...sky, planets: sky.planets.map((p, j) => (j === i ? tidy({ ...p, mu: p.mu * k }) : p)) });
  };
  const addPlanet = () => {
    if (!sky || sky.planets.length >= MOST) { say(`${MOST} planets is the most this sky holds.`); return; }
    const n = sky.planets.length;
    selected = n; edit({ ...sky, planets: [...sky.planets, tidy({ r: 120 + ((n * 97) % 290), deg: 130 + n * 137, mu: 20000 + n * 5000, dir: 1 })] });
  };
  const removePlanet = () => {
    if (!sky || !sky.planets.length) return;
    const i = selected < 0 ? sky.planets.length - 1 : selected;
    selected = -1; edit({ ...sky, planets: sky.planets.filter((_, j) => j !== i) });
  };

  const leaveDemo = () => { if (demo) goChart(0, false); };

  // ---------- the burn ----------
  const burnAlong = (a: number) => {
    if (phase !== 'fly' || !flight || burn) return;
    if (!flight.burn(a)) return;
    burn = { step: flight.step, a }; flash = still() ? 0 : 0.5; sound?.tick(); say('Burn used.');
  };
  /** Reduced motion: the line is already drawn, so the burn is placed on it and the flight drawn again. */
  const burnAt = (index: number, a: number) => {
    if (!flight || burn) return;
    burn = { step: Math.min(flight.step - 1, index * EVERY), a };
    flight = new Flight(chart, aim); path = []; record(flight); phase = 'fly'; finishNow(); poke();
  };
  const nearest = (x: number, y: number) => {
    let best = 0, d = Infinity;
    for (let i = 0; i < path.length; i += 3) { const e = (path[i] - x) ** 2 + (path[i + 1] - y) ** 2; if (e < d) { d = e; best = i / 3; } }
    return best;
  };

  // ---------- hand ----------
  const at2 = (e: PointerEvent | WheelEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const maxPull = () => Math.max(90, Math.min(w, h) * 0.24);
  const pick = (px: number, py: number): number => {
    let best = -2, d = Infinity;
    chart.bodies.forEach((b, i) => {
      place(chart, i, 0, pos);
      const [x, y] = toScreen(view, pos[0], pos[1]), e = Math.hypot(px - x, py - y);
      if (e < Math.max(28, b.R * view.s + 14) && e < d) { d = e; best = i; }
    });
    const [rx, ry] = toScreen(view, chart.rings[0].x, chart.rings[0].y);
    if (Math.hypot(px - rx, py - ry) < Math.min(d, 36)) return -1;
    return best;
  };
  const pairGap = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };

  let tap: { x: number; y: number; id: number; timer: number } | null = null;

  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); canvas.focus({ preventScroll: true });
    if (!sound && !soundOff) { sound = new Sound(); emit(); }
    const [x, y] = at2(e);
    canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, [x, y]);
    leaveDemo();
    if (sky && touches.size === 2) {
      const [a, b] = [...touches.values()]; const i = pick((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      selected = i >= 0 ? i : selected; pinch = pairGap(); grab = null; pulling = null; return;
    }
    if (phase === 'fly' && !still()) { tap = { x, y, id: e.pointerId, timer: window.setTimeout(() => { hurry = true; tap = null; }, 230) }; return; }
    if (phase !== 'aim' && still() && flight && path.length) {
      const [wx, wy] = toWorld(view, x, y), i = nearest(wx, wy), d = Math.hypot(path[i * 3] - wx, path[i * 3 + 1] - wy) * view.s;
      if (d < 70 && d > 6 && !burn && !demo) { burnAt(i, Math.atan2(wy - path[i * 3 + 1], wx - path[i * 3])); return; }
    }
    if (phase !== 'aim') ready();
    if (sky) {
      const hit = pick(x, y);
      if (hit >= -1) { grab = { id: e.pointerId, what: hit }; selected = hit; emit(); poke(); return; }
      selected = -1;
    }
    pulling = { sx: x, sy: y, x, y, id: e.pointerId }; keyed = false; poke();
  };

  const move = (e: PointerEvent) => {
    const [x, y] = at2(e);
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [x, y]);
    if (sky && pinch && touches.size === 2) { const now = pairGap(); if (selected >= 0 && now > 0) weigh(selected, (now / pinch) ** 2); pinch = now; return; }
    if (grab?.id === e.pointerId && sky) {
      const [wx, wy] = toWorld(view, x, y);
      if (grab.what < 0) edit({ ...sky, ring: [Math.round(Math.max(-480, Math.min(480, wx))), Math.round(Math.max(-480, Math.min(480, wy)))] });
      else edit({ ...sky, planets: sky.planets.map((p, j) => (j === grab!.what ? tidy({ ...p, r: Math.hypot(wx, wy), deg: (Math.atan2(wy, wx) * 180) / Math.PI }) : p)) });
      return;
    }
    if (pulling?.id === e.pointerId) {
      pulling.x = x; pulling.y = y;
      const dx = pulling.sx - x, dy = pulling.sy - y, len = Math.hypot(dx, dy);
      if (len > 6) {
        aim.p = Math.min(1, len / maxPull());
        aim.a = view.turned ? Math.atan2(dx, -dy) : Math.atan2(dy, dx);
        preview();
      }
    }
  };

  const up = (e: PointerEvent) => {
    touches.delete(e.pointerId); if (touches.size < 2) pinch = 0;
    if (grab?.id === e.pointerId) {
      // dropped into the sun: gone
      const [x, y] = at2(e), [wx, wy] = toWorld(view, x, y);
      if (sky && grab.what >= 0 && Math.hypot(wx, wy) < 45) { selected = grab.what; removePlanet(); }
      grab = null;
    }
    if (tap?.id === e.pointerId) {
      clearTimeout(tap.timer);
      if (flight && e.type === 'pointerup') { const [wx, wy] = toWorld(view, tap.x, tap.y); burnAlong(Math.atan2(wy - flight.y, wx - flight.x)); }
      tap = null;
    }
    hurry = false;
    if (pulling?.id === e.pointerId) {
      const len = Math.hypot(pulling.sx - pulling.x, pulling.sy - pulling.y);
      pulling = null;
      if (e.type === 'pointerup' && len > 16) launch(); else poke();
    }
  };

  const wheel = (e: WheelEvent) => {
    if (!sky) return;
    const [x, y] = at2(e), i = pick(x, y);
    if (i < 0) return;
    e.preventDefault(); weigh(i, Math.exp(-e.deltaY * 0.0015));
  };

  const screenDir: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const worldDir = ([x, y]: [number, number]) => (view.turned ? Math.atan2(x, -y) : Math.atan2(y, x));

  const key = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || print) return;
    const t = e.target as HTMLElement, onControl = !!t.closest('button, a, input, summary');
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (onControl && (k === 'Enter' || k === ' ')) return;
    const known = k in screenDir || [' ', 'Enter', 'f', 'r', 'n', '[', ']', '+', '=', '-', 'Delete', 'Backspace', 'a', 'Escape'].includes(k);
    if (!known) return;
    e.preventDefault(); leaveDemo();
    if (k === 'r') return ready();
    if (k === 'n') return goChart((at + 1) % (sealed(solved) ? 12 : 13));
    if (k === 'f') { holdKey = true; return; }
    if (sky) {
      if (k === 'a') return addPlanet();
      if (k === '[' || k === ']') { const n = sky.planets.length + 1; selected = ((selected + 1 + (k === ']' ? 1 : n - 1)) % n) - 1; say(selected < 0 ? 'No planet chosen. Arrows aim.' : `Planet ${selected + 1} chosen. Arrows move it, plus and minus change its mass.`); return poke(); }
      if (selected >= 0) {
        if (k === 'Escape') { selected = -1; return say('Arrows aim again.'); }
        if (k === 'Delete' || k === 'Backspace') return removePlanet();
        if (k === '+' || k === '=') return weigh(selected, 1.15);
        if (k === '-') return weigh(selected, 1 / 1.15);
        if (k in screenDir) {
          const p = sky.planets[selected], turn = k === 'ArrowLeft' ? -4 : k === 'ArrowRight' ? 4 : 0, out = k === 'ArrowUp' ? 8 : k === 'ArrowDown' ? -8 : 0;
          return edit({ ...sky, planets: sky.planets.map((q, j) => (j === selected ? tidy({ ...p, deg: p.deg + turn, r: p.r + out }) : q)) });
        }
      }
    }
    if (!sound && !soundOff && (k === ' ' || k === 'Enter')) { sound = new Sound(); emit(); }
    if (phase === 'fly' && !still()) {
      if (k === ' ' && flight) burnAlong(Math.atan2(flight.vy, flight.vx));
      else if (k in screenDir) burnAlong(worldDir(screenDir[k]));
      return;
    }
    if (still() && flight && phase !== 'aim') {
      if (k === '[' || k === ']') { cursor = Math.max(0, Math.min(path.length / 3 - 1, cursor + (k === ']' ? 1 : -1) * Math.ceil(path.length / 120))); return poke(); }
      if (k in screenDir && cursor) return burnAt(cursor, worldDir(screenDir[k]));
    }
    if (k === ' ' || k === 'Enter') { if (e.repeat) return; if (phase !== 'aim') return ready(); return launch(); }
    if (k in screenDir) {
      if (phase !== 'aim') ready();
      const fine = e.shiftKey ? 0.125 : 1;
      if (k === 'ArrowLeft') aim.a -= (Math.PI / 90) * fine;
      if (k === 'ArrowRight') aim.a += (Math.PI / 90) * fine;
      if (k === 'ArrowUp') aim.p = Math.min(1, aim.p + 0.025 * fine);
      if (k === 'ArrowDown') aim.p = Math.max(0.05, aim.p - 0.025 * fine);
      keyed = true; preview();
    }
  };
  const keyUp = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'f') holdKey = false; };

  // ---------- drawing ----------
  let read = '';
  const note = (s: string) => { if (s !== read) readout.textContent = read = s; };

  const draw = (dt: number) => {
    const t = shown, px = 1 / view.s;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = INK.violet; g.fillRect(0, 0, canvas.width, canvas.height);
    apply(g, view, dpr);
    if (shake > 0.01) g.translate(Math.sin(spin * 90) * shake * 7 * px, Math.cos(spin * 71) * shake * 7 * px);
    fabric(g, chart, t, view, w, h, 'rgba(244,235,255,.19)');

    g.globalAlpha = 0.22;
    for (const old of ghosts) trail(g, old, chart.vmax, 1.4 * px);
    g.globalAlpha = 1;

    orrery(g, chart, t, view, spin, flight?.ring ?? 0, selected);

    // the pad: two brass pegs
    const [fx, fy] = chart.from, ux = Math.cos(aim.a), uy = Math.sin(aim.a), peg = 17 * px;
    const stretch = phase === 'aim' && (pulling || keyed || demo) ? aim.p * maxPull() * px * (demo ? Math.min(1, since / 0.8) : 1) : 0;
    const snap = Math.exp(-twang * 7) * Math.cos(twang * 34) * 24 * px;
    const bx = fx - ux * stretch + (phase !== 'aim' ? ux * snap : 0), by = fy - uy * stretch + (phase !== 'aim' ? uy * snap : 0);
    g.strokeStyle = INK.pale; g.lineWidth = 2 * px;
    g.beginPath(); g.moveTo(fx - uy * peg, fy + ux * peg); g.lineTo(bx, by); g.lineTo(fx + uy * peg, fy - ux * peg); g.stroke();
    g.fillStyle = INK.brass;
    for (const s of [-1, 1]) { g.beginPath(); g.arc(fx - uy * peg * s, fy + ux * peg * s, 5 * px, 0, TAU); g.fill(); }

    if (phase === 'aim') {
      // only the first few days are promised
      const n = ghost.length / 3;
      g.fillStyle = INK.pale;
      for (let i = 1; i < n; i += 2) { g.globalAlpha = 0.9 * (1 - i / n); g.beginPath(); g.arc(ghost[i * 3], ghost[i * 3 + 1], 2.6 * px, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
      const breathe = still() || pulling || keyed || demo ? 0 : Math.sin(spin * 2.4) * 2 * px;
      probe(g, bx + ux * breathe, by + uy * breathe, aim.a, px * 1.25, pulling || demo ? (stretch / px) * 0.0012 : 0);
      if (!pulling && !keyed && !demo) {
        g.strokeStyle = INK.brass; g.lineWidth = 1.5 * px; g.globalAlpha = still() ? 0.8 : 1 - ((spin * 0.7) % 1);
        g.beginPath(); g.arc(fx, fy, (26 + (still() ? 0 : ((spin * 0.7) % 1) * 22)) * px, 0, TAU); g.stroke(); g.globalAlpha = 1;
      }
    }
    if (path.length) {
      trail(g, path, chart.vmax, 3.2 * px);
      if (still()) {
        // still exposures in place of movement
        for (let k = 1; k < 7; k++) {
          const i = Math.floor(((path.length / 3 - 1) * k) / 7), when = i * EVERY * DT;
          g.globalAlpha = 0.45;
          for (let b = 0; b < chart.bodies.length; b++) { place(chart, b, when, pos); g.strokeStyle = INK.pale; g.lineWidth = px; g.beginPath(); g.arc(pos[0], pos[1], Math.max(chart.bodies[b].R, 5 * px), 0, TAU); g.stroke(); g.fillStyle = INK.pale; g.fillText(String(k), pos[0], pos[1]); }
          g.beginPath(); g.arc(path[i * 3], path[i * 3 + 1], 4 * px, 0, TAU); g.fillStyle = INK.pale; g.fill();
          g.globalAlpha = 1;
        }
        if (cursor && !burn) { g.strokeStyle = INK.brass; g.lineWidth = 2 * px; g.beginPath(); g.arc(path[cursor * 3], path[cursor * 3 + 1], 10 * px, 0, TAU); g.stroke(); }
      }
    }
    if (flight && (phase === 'fly' || phase === 'arrived')) {
      probe(g, flight.x, flight.y, Math.atan2(flight.vy, flight.vx), px * 1.15);
      g.strokeStyle = speedColour(flight.speed, chart.vmax); g.lineWidth = 2 * px;
      g.beginPath(); g.arc(flight.x, flight.y, 15 * px, 0, TAU); g.stroke();
      if (burn && flight.step - burn.step < 80) {
        const k = (flight.step - burn.step) / 80;
        g.strokeStyle = INK.hot; g.lineWidth = (1 - k) * 8 * px; g.beginPath(); g.moveTo(flight.x, flight.y);
        g.lineTo(flight.x - Math.cos(burn.a) * (50 - k * 30) * px, flight.y - Math.sin(burn.a) * (50 - k * 30) * px); g.stroke();
      }
    }
    if (burst > 0.01 && phase === 'crashed') {
      const k = 1 - burst;
      for (let i = 0; i < SPARKS; i++) {
        g.fillStyle = i % 3 === 0 ? INK.brass : i % 3 === 1 ? INK.hot : INK.pale; g.globalAlpha = burst;
        const x = sparks[i * 4] + sparks[i * 4 + 2] * k * 0.9, y = sparks[i * 4 + 1] + sparks[i * 4 + 3] * k * 0.9;
        g.fillRect(x, y, (2 + (i % 4)) * px, (2 + (i % 4)) * px);
      }
      g.globalAlpha = burst; g.strokeStyle = INK.pale; g.lineWidth = 3 * px * burst; g.beginPath(); g.arc(burstAt[0], burstAt[1], k * 120 * px, 0, TAU); g.stroke(); g.globalAlpha = 1;
    }

    // screen space: paper grain, the pull string, and the arrow to a lost probe
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    pattern ??= g.createPattern(paperGrain(), 'repeat');
    g.fillStyle = pattern!; g.fillRect(0, 0, w, h);
    if (pulling) {
      g.strokeStyle = 'rgba(255,207,92,.8)'; g.lineWidth = 1.5; g.setLineDash([2, 6]);
      g.beginPath(); g.moveTo(pulling.sx, pulling.sy); g.lineTo(pulling.x, pulling.y); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.arc(pulling.x, pulling.y, 20, 0, TAU); g.stroke();
      g.beginPath(); g.arc(pulling.sx, pulling.sy, 4, 0, TAU); g.stroke();
    }
    if (flight && phase === 'lost') {
      const [x, y] = toScreen(view, flight.x, flight.y), ex = Math.max(34, Math.min(w - 34, x)), ey = Math.max(130, Math.min(h - 210, y));
      g.save(); g.translate(ex, ey); g.rotate(Math.atan2(y - h / 2, x - w / 2));
      g.fillStyle = INK.hot; g.beginPath(); g.moveTo(14, 0); g.lineTo(-8, -9); g.lineTo(-8, 9); g.fill(); g.restore();
      g.fillStyle = INK.pale; g.font = `600 14px ${fonts.text}`; g.textAlign = ex > w / 2 ? 'right' : 'left';
      g.fillText(`${Math.round(far)} out`, ex + (ex > w / 2 ? -18 : 18), ey + 5); g.textAlign = 'left';
    }
    if (flash > 0.01) { g.globalAlpha = flash * 0.35; g.fillStyle = phase === 'arrived' ? INK.pale : INK.hot; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }

    if (phase === 'aim') note(demo ? 'Demonstration. Touch anywhere to take over.' : `Pull ${Math.round(aim.p * 100)}%`);
    else if (flight) note(`Day ${flight.t.toFixed(1)}, speed ${Math.round(flight.speed)}${burn ? ', burn used' : ''}${hurry || holdKey ? ', hurrying' : ''}`);
    void dt;
  };

  const tick = (now: number) => {
    const reduce = still();
    if (!reduce) raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (document.hidden) return;
    if (!reduce) {
      spin += dt; since += dt; twang += dt;
      shake *= Math.exp(-dt * 7); flash *= Math.exp(-dt * 5); burst = Math.max(0, burst - dt * 0.8);
      if (phase === 'fly' && flight) {
        acc += (dt * RATE * (hurry || holdKey ? 5 : 1)) / DT;
        const n = Math.floor(acc); acc -= n;
        run(n); shown = flight.t;
        if (sound && !demo) {
          for (let i = 0; i < chart.bodies.length; i++) { place(chart, i, flight.t, pos); sound.hear(i, Math.hypot(pos[0] - flight.x, pos[1] - flight.y), dt); }
          if (chart.mu > 0) sound.hear(chart.bodies.length, Math.hypot(flight.x, flight.y) * 1.3, dt);
        }
        if (flight.end !== 'flying') finish();
      } else if (phase === 'aim') shown += (0 - shown) * Math.min(1, dt * 14);
      if (phase === 'lost' && flight) far += flight.speed * dt * RATE;
      if (demo) {
        if (phase === 'aim' && since > 1.1) launch();
        else if (phase !== 'aim' && phase !== 'fly' && since > 2.6) { since = 0; ready(); }
      } else if (phase === 'lost' || phase === 'crashed' || phase === 'spent') { if (since > 2.2) ready(); }
    } else if (phase === 'aim') shown = 0;
    dirty = false;
    draw(dt);
  };

  const size = () => {
    const b = canvas.getBoundingClientRect();
    w = b.width; h = b.height; dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); pattern = null;
    fit(); if (dirty || still()) poke(); else draw(0);
  };

  const fromHash = () => {
    const hash = window.location.hash, s = decode(hash), m = /^#c=(\d{1,2})$/.exec(hash), i = m ? Number(m[1]) - 1 : -1;
    if (s) { goSky(s, false); return true; }
    if (CHARTS[i] && !(i === 12 && sealed(solved))) { goChart(i, false); return true; }
    return false;
  };

  const demonstrate = () => {
    demo = true; sky = null; at = DEMO; chart = CHARTS[DEMO]; Object.assign(aim, { a: CHARTS[DEMO].solve.a, p: CHARTS[DEMO].solve.p });
    fit(); phase = 'aim'; since = 0; preview();
    if (still()) launch(); else emit();
  };

  const motion = () => { cancelAnimationFrame(raf); last = 0; if (still() && phase === 'fly') finishNow(); raf = requestAnimationFrame(tick); };
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('hashchange', fromHash);
  size();
  if (!fromHash()) demonstrate();
  raf = requestAnimationFrame(tick);

  return {
    goChart,
    retry: () => { leaveDemo(); ready(); },
    hold: (on: boolean) => { hurry = on; },
    /** The button's burn pushes the way the probe is already going. */
    burn: () => {
      if (!flight) return;
      if (still()) return burnAt(Math.floor(path.length / 6), Math.atan2(path[Math.floor(path.length / 6) * 3 + 1] - path[Math.floor(path.length / 6) * 3 - 2], path[Math.floor(path.length / 6) * 3] - path[Math.floor(path.length / 6) * 3 - 3]));
      burnAlong(Math.atan2(flight.vy, flight.vx));
    },
    sound: () => {
      if (!sound) { sound = new Sound(); soundOff = false; } else { soundOff = !soundOff; sound.on(!soundOff); }
      emit();
    },
    sky: (on: boolean) => { if (on) goSky(sky ?? DEFAULT_SKY); else goChart(at); poke(); },
    addPlanet, removePlanet,
    heavier: (k: number) => weigh(selected < 0 ? 0 : selected, k),
    close: () => { print = null; ready(); canvas.focus({ preventScroll: true }); },
    motion,
    dispose: () => {
      cancelAnimationFrame(raf); ro.disconnect(); prints++;
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key); window.removeEventListener('keyup', keyUp); window.removeEventListener('hashchange', fromHash);
      sound?.close(); sound = null;
    },
  };
}
export type Game = ReturnType<typeof start>;
