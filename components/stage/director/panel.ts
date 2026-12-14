import type { Knot, Shots } from '../shots';

export interface PanelHooks {
  scrub(p: number): void;
  release(): void;
  overview(on: boolean): void;
  select(i: number): void;
  /** Mutate the draft; the controller re-applies and refreshes. */
  edit(fn: (k: Knot) => void): void;
  add(): void;
  remove(): void;
  reset(): void;
  copy(): void;
  download(): void;
}

export interface Panel {
  root: HTMLElement;
  render(shots: Shots, sel: number, error: string | null): void;
  setScrub(p: number, held: boolean): void;
  flash(msg: string): void;
  dispose(): void;
}

const CSS = `
.dir-panel{position:fixed;top:0;right:0;bottom:0;width:320px;box-sizing:border-box;z-index:2147483000;overflow-x:hidden;overflow-y:auto;
background:rgba(8,8,10,.92);color:#cfcfd4;border-left:1px solid rgba(255,255,255,.12);padding:12px;
font:400 11px/1.4 var(--mono,ui-monospace,monospace);font-variant-numeric:tabular-nums;letter-spacing:.02em;backdrop-filter:blur(8px)}
.dir-panel *{box-sizing:border-box}
.dir-panel h1{font:500 11px/1 var(--mono,ui-monospace,monospace);letter-spacing:.14em;text-transform:uppercase;margin:0 0 10px;padding:0;border:0;color:#fff;display:flex;justify-content:space-between}
.dir-panel h2{font:400 10px/1 var(--mono,ui-monospace,monospace);letter-spacing:.14em;text-transform:uppercase;margin:14px 0 6px;padding:0;border:0;color:#8a8a92}
.dir-panel .d-row{display:flex;gap:6px;align-items:center;margin:0 0 6px;padding:0;border:0;flex-wrap:wrap}
.dir-panel button{font:inherit;color:#e8e8ec;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);border-radius:3px;padding:5px 8px;cursor:pointer}
.dir-panel button:hover{background:rgba(255,255,255,.14)}
.dir-panel button.on{background:#ffb454;color:#111;border-color:#ffb454}
.dir-panel input[type=range]{width:100%;margin:2px 0 6px;accent-color:#ffb454}
.dir-panel input[type=number]{width:100%;min-width:0;font:inherit;color:#fff;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.14);border-radius:3px;padding:4px 5px}
.dir-panel input[type=number]:disabled{opacity:.45}
.dir-panel .d-grid{display:grid;gap:5px;margin-bottom:6px}
.dir-panel .d-grid label{display:flex;flex-direction:column;gap:2px;color:#8a8a92;min-width:0}
.dir-panel .d-knots{display:flex;flex-wrap:wrap;gap:4px}
.dir-panel .d-knots button{padding:3px 6px}
.dir-panel .d-err{color:#ff6b6b;min-height:14px;word-break:break-word}
.dir-panel .d-hint{color:#6e6e76;margin-top:12px}
`;

const FIELDS: { title: string; labels: string[]; get(k: Knot): number[]; set(k: Knot, i: number, v: number): void }[] = [
  { title: 'cam', labels: ['x', 'y', 'z'], get: (k) => k.cam, set: (k, i, v) => { k.cam[i] = v; } },
  { title: 'look', labels: ['x', 'y', 'z'], get: (k) => k.look, set: (k, i, v) => { k.look[i] = v; } },
  { title: 'rig', labels: ['x', 'y', 'rotX', 'rotY'], get: (k) => k.rig, set: (k, i, v) => { k.rig[i] = v; } },
  { title: 'lens', labels: ['fov', 'roll', 'dof', 'focusBias'], get: (k) => { const l = k.lens; return [l.fov, l.roll, l.dof, l.focusBias]; },
    set: (k, i, v) => { (['fov', 'roll', 'dof', 'focusBias'] as const).forEach((n, j) => { if (j === i) k.lens[n] = v; }); } },
];

export function createPanel(hooks: PanelHooks): Panel {
  const style = document.createElement('style');
  style.dataset.director = '';
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('aside');
  root.className = 'dir-panel';
  root.innerHTML = `
<h1><span>Director</span><span class="d-p">p 0.000</span></h1>
<div class="d-row"><input class="d-slide" type="range" min="0" max="4" step="0.001" value="0"></div>
<div class="d-row"><button class="d-release">Release</button><button class="d-over">Overview</button><span class="d-state"></span></div>
<h2>Knots</h2><div class="d-knots"></div>
<div class="d-row" style="margin-top:6px"><button class="d-add">Add (K)</button><button class="d-del">Delete</button></div>
<div class="d-fields"></div>
<div class="d-err"></div>
<h2>Data</h2>
<div class="d-row"><button class="d-copy">Copy JSON</button><button class="d-dl">Download</button><button class="d-reset">Reset</button></div>
<div class="d-hint">K add knot · Del remove · [ ] step · drag handle (amber) · Shift-drag or cyan handle moves look · Alt-drag orbits overview</div>`;
  document.body.appendChild(root);
  const $ = <T extends HTMLElement>(s: string) => root.querySelector(s) as T;
  const slide = $<HTMLInputElement>('.d-slide'), pEl = $('.d-p'), stateEl = $('.d-state'), knotsEl = $('.d-knots'), fieldsEl = $('.d-fields'), errEl = $('.d-err');
  const overBtn = $<HTMLButtonElement>('.d-over'), delBtn = $<HTMLButtonElement>('.d-del');
  let over = false, built = '', stickyFlash = 0;

  slide.addEventListener('input', () => hooks.scrub(parseFloat(slide.value)));
  $('.d-release').addEventListener('click', () => hooks.release());
  overBtn.addEventListener('click', () => { over = !over; overBtn.classList.toggle('on', over); hooks.overview(over); });
  $('.d-add').addEventListener('click', () => hooks.add());
  delBtn.addEventListener('click', () => hooks.remove());
  $('.d-copy').addEventListener('click', () => hooks.copy());
  $('.d-dl').addEventListener('click', () => hooks.download());
  $('.d-reset').addEventListener('click', () => hooks.reset());

  const inputs: HTMLInputElement[] = [];
  function build(shots: Shots, sel: number) {
    knotsEl.textContent = '';
    shots.knots.forEach((k, i) => {
      const b = document.createElement('button');
      b.textContent = String(+k.p.toFixed(3));
      b.dataset.i = String(i);
      b.addEventListener('click', () => hooks.select(i));
      knotsEl.appendChild(b);
    });
    fieldsEl.textContent = '';
    inputs.length = 0;
    const mkGrid = (title: string, cols: number, labels: string[], onInput: (i: number, v: number) => void) => {
      const h = document.createElement('h2'); h.textContent = title; fieldsEl.appendChild(h);
      const g = document.createElement('div'); g.className = 'd-grid'; g.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
      labels.forEach((l, i) => {
        const lab = document.createElement('label'); lab.append(l);
        const inp = document.createElement('input'); inp.type = 'number'; inp.step = '0.01';
        inp.addEventListener('input', () => { const v = parseFloat(inp.value); if (Number.isFinite(v)) onInput(i, v); });
        lab.appendChild(inp); g.appendChild(lab); inputs.push(inp);
      });
      fieldsEl.appendChild(g);
    };
    mkGrid('p', 3, ['p'], (_i, v) => hooks.edit((k) => { k.p = v; }));
    FIELDS.forEach((f) => mkGrid(f.title, f.labels.length === 3 ? 3 : 4, f.labels, (i, v) => hooks.edit((k) => f.set(k, i, v))));
    void sel;
  }

  function render(shots: Shots, sel: number, error: string | null) {
    const sig = shots.knots.map((k) => k.p).join(',');
    if (sig !== built) { built = sig; build(shots, sel); }
    knotsEl.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === sel));
    const k = shots.knots[sel];
    const integer = k ? Number.isInteger(k.p) : true;
    delBtn.disabled = integer;
    if (k) {
      const vals = [[k.p], ...FIELDS.map((f) => f.get(k))].flat();
      inputs.forEach((inp, i) => {
        if (document.activeElement !== inp) inp.value = String(+vals[i].toFixed(4));
        inp.disabled = i === 0 && integer;
      });
    }
    if (!stickyFlash) errEl.textContent = error ?? '';
  }

  return {
    root,
    render,
    setScrub(p, held) {
      pEl.textContent = `p ${p.toFixed(3)}`;
      stateEl.textContent = held ? 'scrubbing' : 'scroll';
      if (document.activeElement !== slide) slide.value = String(p);
    },
    flash(msg) {
      errEl.textContent = msg; errEl.style.color = '#8fd18f';
      stickyFlash = window.setTimeout(() => { stickyFlash = 0; errEl.textContent = ''; errEl.style.color = ''; }, 1600);
    },
    dispose() { clearTimeout(stickyFlash); root.remove(); style.remove(); },
  };
}
