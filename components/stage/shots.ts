/** Camera shots: the knots the camera flies through. Data lives in shots.json; the validator is here. */

export type V3 = [number, number, number];
/** fov in degrees; roll in radians (added to the scroll roll); dof/focusBias feed the depth-of-field uniforms. */
export interface Lens { fov: number; roll: number; dof: number; focusBias: number }
export interface Knot { p: number; cam: V3; look: V3; rig: [number, number, number, number]; lens: Lens }
export interface Detour {
  id: string;
  fromP: number;
  toP?: number;
  cam: V3;
  look: V3;
  lens?: Partial<Lens>;
}
export interface Shots {
  version: 1;
  interp: 'catmull' | 'linear';
  alpha: number;
  tension: number;
  /** Sorted by p; must include p = 0, 1, 2, 3, 4. */
  knots: Knot[];
  /** Optional side-path camera detours (Phase 3+). */
  detours?: Detour[];
}

function fail(path: string, msg: string): never { throw new Error(`shots${path}: ${msg}`); }
function num(x: unknown, path: string): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) fail(path, 'expected a finite number');
  return x;
}
function vec(x: unknown, n: number, path: string): number[] {
  if (!Array.isArray(x) || x.length !== n) fail(path, `expected an array of ${n} numbers`);
  return x.map((v, i) => num(v, `${path}[${i}]`));
}

export function parseShots(x: unknown): Shots {
  if (!x || typeof x !== 'object') fail('', 'expected an object');
  const o = x as Record<string, unknown>;
  if (o.version !== 1) fail('.version', 'expected 1');
  if (o.interp !== 'catmull' && o.interp !== 'linear') fail('.interp', "expected 'catmull' or 'linear'");
  const alpha = num(o.alpha, '.alpha'), tension = num(o.tension, '.tension');
  if (alpha < 0 || alpha > 1) fail('.alpha', 'expected 0..1');
  if (tension < -1 || tension > 1) fail('.tension', 'expected -1..1');
  if (!Array.isArray(o.knots)) fail('.knots', 'expected an array');
  const knots: Knot[] = o.knots.map((k: unknown, i: number) => {
    const path = `.knots[${i}]`;
    if (!k || typeof k !== 'object') fail(path, 'expected an object');
    const r = k as Record<string, unknown>;
    const l = r.lens as Record<string, unknown> | undefined;
    if (!l || typeof l !== 'object') fail(`${path}.lens`, 'expected an object');
    const fov = num(l.fov, `${path}.lens.fov`);
    if (fov <= 1 || fov >= 120) fail(`${path}.lens.fov`, 'expected 1..120 degrees');
    return {
      p: num(r.p, `${path}.p`),
      cam: vec(r.cam, 3, `${path}.cam`) as V3,
      look: vec(r.look, 3, `${path}.look`) as V3,
      rig: vec(r.rig, 4, `${path}.rig`) as Knot['rig'],
      lens: { fov, roll: num(l.roll, `${path}.lens.roll`), dof: num(l.dof, `${path}.lens.dof`), focusBias: num(l.focusBias, `${path}.lens.focusBias`) },
    };
  });
  if (knots.length < 2) fail('.knots', 'need at least 2 knots');
  for (let i = 1; i < knots.length; i++) {
    if (!(knots[i].p > knots[i - 1].p)) fail(`.knots[${i}].p`, 'knots must be strictly increasing in p');
  }
  for (let p = 0; p <= 4; p++) {
    if (!knots.some((k) => k.p === p)) fail('.knots', `missing the knot at p=${p}`);
  }
  if (knots[0].p < 0 || knots[knots.length - 1].p > 4) fail('.knots', 'p must stay within 0..4');
  const out: Shots = { version: 1, interp: o.interp, alpha, tension, knots };
  if (o.detours !== undefined) {
    if (!Array.isArray(o.detours)) fail('.detours', 'expected an array');
    out.detours = o.detours.map((d: unknown, i: number) => {
      const dp = `.detours[${i}]`;
      if (!d || typeof d !== 'object') fail(dp, 'expected an object');
      const dr = d as Record<string, unknown>;
      if (typeof dr.id !== 'string' || !dr.id) fail(`${dp}.id`, 'expected a non-empty string');
      const det: Detour = {
        id: dr.id,
        fromP: num(dr.fromP, `${dp}.fromP`),
        cam: vec(dr.cam, 3, `${dp}.cam`) as V3,
        look: vec(dr.look, 3, `${dp}.look`) as V3,
      };
      if (dr.toP !== undefined) det.toP = num(dr.toP, `${dp}.toP`);
      if (dr.lens !== undefined) {
        if (!dr.lens || typeof dr.lens !== 'object') fail(`${dp}.lens`, 'expected an object');
        const dl = dr.lens as Record<string, unknown>;
        const lens: Partial<Lens> = {};
        if (dl.fov !== undefined) lens.fov = num(dl.fov, `${dp}.lens.fov`);
        if (dl.roll !== undefined) lens.roll = num(dl.roll, `${dp}.lens.roll`);
        if (dl.dof !== undefined) lens.dof = num(dl.dof, `${dp}.lens.dof`);
        if (dl.focusBias !== undefined) lens.focusBias = num(dl.focusBias, `${dp}.lens.focusBias`);
        det.lens = lens;
      }
      return det;
    });
  }
  return out;
}
