/** The window: GL, the drops, the fogged pane and the clock of the ride. Lives outside React. */
import { CHUNK, WEATHER_MIX, clock, lightAt, makeJourney, makeLight, placeName, rng, skyBody, wrapHour, type Journey, type Weather } from './journey';
import { DROP_F, DROP_V, FADE_F, FULL, GLASS, WORLD } from './shaders';
import type { Sound } from './audio';

const HORIZON = 0.52, TOP_SPEED = 52, MAX_DROPS = 320, TEXELS = 512, BRAKE = 5;
export interface Status { hour: number; km: number; next: string; place: string; stopped: boolean; rare: boolean }

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
function program(gl: WebGL2RenderingContext, vs: string, fs: string): Prog {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s); gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  const u: Prog['u'] = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}

export interface Opts { seed: number; km: number; hour: number; weather: Weather; font: string; reduced: () => boolean; sound: Sound; onStatus: (s: Status) => void }

export function createRide(canvas: HTMLCanvasElement, orb: HTMLElement, opts: Opts) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const world = program(gl, FULL, WORLD), glass = program(gl, FULL, GLASS), dropProg = program(gl, DROP_V, DROP_F), fade = program(gl, FULL, FADE_F);
  const journey: Journey = makeJourney(opts.seed);
  const light = makeLight(), sound = opts.sound;

  const s = {
    dist: opts.km * 1000, speed: 37, lever: 0.72, hour: opts.hour, weather: opts.weather as Weather,
    cloud: 0, rain: 0, snow: 0, fog: 0, cover: 0, frost: 0, wet: 0, flash: 0, nextFlash: 3, flashT: 9,
    time: 0, ride: 0, station: -1e9, stationName: '', passX: 0, passV: 0, passLen: 0, passInk: false, nextTrain: 0,
    place: placeName(rng(opts.seed)), inTunnel: 0, shake: 0,
  };
  { const m = WEATHER_MIX[s.weather]; [s.cloud, s.rain, s.snow, s.fog] = m; s.cover = s.snow; s.frost = s.snow * 0.5; s.wet = s.rain; }

  // ---- textures and targets ----
  const tex = (filter: number, wrap: number = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const lineTex = tex(gl.LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TEXELS, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const cell = new Uint8Array(8);
  let lo = 1, hi = 0; // chunks currently written
  const writeChunk = (i: number) => {
    journey.sample(Math.max(0, i * CHUNK), cell);
    const x = ((i % TEXELS) + TEXELS) % TEXELS;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, cell, 0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, cell, 4);
  };
  const stream = () => {
    const c = Math.floor(s.dist / CHUNK), from = c - 200, to = c + 300;
    gl.bindTexture(gl.TEXTURE_2D, lineTex);
    if (from > hi || to < lo) { for (let i = from; i <= to; i++) writeChunk(i); lo = from; hi = to; return; }
    while (hi < to) writeChunk(++hi);
    lo = Math.max(lo, hi - TEXELS + 1);
    while (lo > from) writeChunk(--lo);
    hi = Math.min(hi, lo + TEXELS - 1);
  };

  const signCanvas = document.createElement('canvas'); signCanvas.width = 768; signCanvas.height = 160;
  const signTex = tex(gl.LINEAR);
  const paintSign = () => {
    const g = signCanvas.getContext('2d')!;
    g.fillStyle = '#F3E9D8'; g.fillRect(0, 0, 768, 160);
    g.strokeStyle = '#22303C'; g.lineWidth = 12; g.strokeRect(12, 12, 744, 136);
    g.fillStyle = '#22303C'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 76px ${opts.font}`;
    g.fillText(s.stationName, 384, 84, 700);
    gl.bindTexture(gl.TEXTURE_2D, signTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, signCanvas);
  };
  paintSign();

  // The pane: fog is white on black; ink remembers where a finger has been.
  const mist = document.createElement('canvas'), ink = document.createElement('canvas');
  mist.width = ink.width = 512; mist.height = ink.height = 384;
  const mg = mist.getContext('2d', { willReadFrequently: true })!, ig = ink.getContext('2d')!;
  mg.fillStyle = '#000'; mg.fillRect(0, 0, 512, 384);
  mg.lineCap = ig.lineCap = mg.lineJoin = ig.lineJoin = 'round';
  const mistTex = tex(gl.LINEAR), inkTex = tex(gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_2D, inkTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink);
  // the drawing, cropped to its own edges, for the other train's window
  const framed = document.createElement('canvas'); framed.width = framed.height = 256;
  const box = [1, 1, 0, 0];
  let mistDirty = true, mistUntil = 0, evap = 0, drawn = 0, lastStroke = -99;

  let sceneTex = tex(gl.LINEAR), heightTex = tex(gl.LINEAR);
  const sceneFbo = gl.createFramebuffer()!, heightFbo = gl.createFramebuffer()!;
  let W = 0, H = 0, sw = 0, sh = 0, hw = 0, hh = 0, aspect = 1.5;
  const size = () => {
    const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!cw || !ch) return;
    aspect = cw / ch;
    W = Math.round(cw * Math.min(dpr, 1.5)); H = Math.round(ch * Math.min(dpr, 1.5));
    const k = Math.min(dpr * 0.62, Math.sqrt(1_100_000 / (cw * ch)));
    sw = Math.round(cw * Math.max(k, 0.75)); sh = Math.round(ch * Math.max(k, 0.75));
    hw = Math.round(W / 2); hh = Math.round(H / 2);
    canvas.width = W; canvas.height = H;
    mist.height = ink.height = Math.round(512 / aspect);
    mg.fillStyle = '#000'; mg.fillRect(0, 0, mist.width, mist.height); mg.lineCap = ig.lineCap = mg.lineJoin = ig.lineJoin = 'round'; mistDirty = true;
    gl.deleteTexture(sceneTex); gl.deleteTexture(heightTex);
    sceneTex = tex(gl.LINEAR_MIPMAP_LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(sw, sh))) + 1, gl.RGBA8, sw, sh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
    heightTex = tex(gl.LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, hw, hh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, heightFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, heightTex, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  };

  // ---- rain on the glass ----
  const dx = new Float32Array(MAX_DROPS), dy = new Float32Array(MAX_DROPS), dr = new Float32Array(MAX_DROPS), dvx = new Float32Array(MAX_DROPS), dvy = new Float32Array(MAX_DROPS);
  const verts = new Float32Array(MAX_DROPS * 4);
  let count = 0, spawn = 0;
  const vao = gl.createVertexArray()!, buf = gl.createBuffer()!, empty = gl.createVertexArray()!;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const remove = (i: number) => { count--; dx[i] = dx[count]; dy[i] = dy[count]; dr[i] = dr[count]; dvx[i] = dvx[count]; dvy[i] = dvy[count]; };
  const add = (x: number, y: number, r: number) => { if (count >= MAX_DROPS) return; dx[count] = x; dy[count] = y; dr[count] = r; dvx[count] = 0; dvy[count] = 0; count++; };
  const rainStep = (dt: number) => {
    spawn += dt * s.rain * 110 * aspect * (s.inTunnel ? 0 : 1);
    for (; spawn >= 1; spawn--) {
      const big = Math.random();
      add(Math.random() * aspect * 1.2, Math.random() * 1.1 - 0.1, big > 0.96 ? 0.014 + Math.random() * 0.008 : 0.0035 + big * big * 0.0075);
      sound.drip(big);
    }
    const wind = -s.speed * 0.0075;
    for (let i = count - 1; i >= 0; i--) {
      const heavy = dr[i] - 0.0095;
      if (heavy > 0) {
        const k = Math.min(1, heavy * 130);
        dvx[i] += (wind * k - dvx[i]) * dt * 5;
        dvy[i] += ((0.05 + heavy * 16) * k - dvy[i]) * dt * 4;
        dx[i] += (dvx[i] + (Math.random() - 0.5) * 0.06) * dt; dy[i] += dvy[i] * dt;
        dr[i] -= dt * 0.0009;
        for (let j = count - 1; j >= 0; j--) {
          if (j === i || dr[j] > dr[i]) continue;
          const ax = dx[j] - dx[i], ay = dy[j] - dy[i], m = dr[i] + dr[j] * 0.7;
          if (ax * ax + ay * ay < m * m) {
            dr[i] = Math.min(0.026, Math.cbrt(dr[i] ** 3 + dr[j] ** 3 * 0.8));
            remove(j);
            if (i === count) i = j;
          }
        }
      } else if (Math.random() < dt * (0.03 + (s.rain ? 0 : 0.4))) dr[i] -= 0.004;
      if (dy[i] > 1.05 || dx[i] < -0.05 || dr[i] < 0.0025) remove(i);
    }
  };
  const drawDrops = (dt: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, heightFbo); gl.viewport(0, 0, hw, hh);
    gl.enable(gl.BLEND);
    gl.useProgram(fade.p); gl.bindVertexArray(empty);
    gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(fade.u.a, dt ? Math.min(1, dt * (5 + s.speed * 0.1)) : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (let i = 0; i < count; i++) { const k = i * 4; verts[k] = dx[i] / aspect; verts[k + 1] = dy[i]; verts[k + 2] = dr[i]; verts[k + 3] = 1; }
    gl.useProgram(dropProg.p); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts, 0, count * 4);
    gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform2f(dropProg.u.res, hw, hh);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
  };

  // ---- breath and finger ----
  const wake = () => { mistDirty = true; mistUntil = s.time + 90; };
  /** x, y as fractions of the window from its top left. */
  const breathe = (x: number, y: number, amount: number, radius = 0.3) => {
    const w = mist.width, h = mist.height, r = radius * h;
    mg.save(); mg.beginPath();
    // a breath is not a circle: one soft middle and six uneven puffs round it
    for (let i = 0; i < 7; i++) {
      const cx = x * w + (i ? Math.cos(i * 1.05 + 0.4) * r * 0.66 : 0), cy = y * h + (i ? Math.sin(i * 1.05 + 0.4) * r * 0.42 : 0), pr = i ? r * (0.34 + 0.24 * ((i * 0.618) % 1)) : r * 0.92;
      const g = mg.createRadialGradient(cx, cy, 0, cx, cy, pr);
      g.addColorStop(0, `rgba(255,255,255,${amount})`); g.addColorStop(0.4, `rgba(255,255,255,${amount * 0.7})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      mg.fillStyle = g; mg.fillRect(cx - pr, cy - pr, pr * 2, pr * 2);
      mg.rect(cx - pr, cy - pr, pr * 2, pr * 2);
    }
    mg.clip();
    mg.globalAlpha = amount * 0.45; mg.drawImage(ink, 0, 0); // old marks come back under fresh breath
    mg.restore(); wake();
  };
  const fogged = (x: number, y: number) => mg.getImageData(Math.min(mist.width - 1, Math.max(0, x * mist.width)) | 0, Math.min(mist.height - 1, Math.max(0, y * mist.height)) | 0, 1, 1).data[0] > 110;
  const stroke = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => {
    g.strokeStyle = '#000'; g.lineWidth = Math.max(12, mist.height * 0.044);
    g.beginPath(); g.moveTo(x0 * mist.width, y0 * mist.height); g.lineTo(x1 * mist.width + 0.01, y1 * mist.height); g.stroke();
  };
  const wipe = (x0: number, y0: number, x1: number, y1: number, keep = true) => {
    stroke(mg, x0, y0, x1, y1);
    if (keep) {
      if (s.time - lastStroke > 25) { ig.clearRect(0, 0, ink.width, ink.height); drawn = 0; box[0] = box[1] = 1; box[2] = box[3] = 0; }
      box[0] = Math.min(box[0], x0, x1); box[1] = Math.min(box[1], y0, y1); box[2] = Math.max(box[2], x0, x1); box[3] = Math.max(box[3], y0, y1);
      lastStroke = s.time; stroke(ig, x0, y0, x1, y1); drawn += Math.hypot(x1 - x0, y1 - y0);
      // a finger drags water off the glass too
      const px = x1 * aspect;
      for (let i = count - 1; i >= 0; i--) if (Math.hypot(dx[i] - px, dy[i] - y1) < 0.035) remove(i);
    }
    wake();
  };
  const wipeAll = () => { mg.fillStyle = '#000'; mg.fillRect(0, 0, mist.width, mist.height); ig.clearRect(0, 0, ink.width, ink.height); drawn = 0; box[0] = box[1] = 1; box[2] = box[3] = 0; wake(); };

  // ---- the ride ----
  const spawnTrain = () => {
    s.passInk = drawn > 0.25;
    if (s.passInk) {
      const g = framed.getContext('2d')!, w = (box[2] - box[0]) * ink.width, h = (box[3] - box[1]) * ink.height, side = Math.max(w, h) * 1.25 + 12;
      g.clearRect(0, 0, 256, 256);
      g.drawImage(ink, box[0] * ink.width + (w - side) / 2, box[1] * ink.height + (h - side) / 2, side, side, 0, 0, 256, 256);
      gl.bindTexture(gl.TEXTURE_2D, inkTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, framed);
    }
    // Theirs is slow when there is something on their window worth reading.
    s.passV = s.passInk ? -5 : -(s.speed + 48);
    s.passLen = s.passInk ? 92 : 150;
    s.passX = 4 * aspect;
    s.shake = s.passInk ? 0.4 : 1;
    sound.pass(s.passInk);
  };
  let tunnelA = -1e9, tunnelB = -1e9, next = '';
  const readEvents = () => {
    journey.extend(s.dist + 12000);
    const ev = journey.events;
    tunnelA = tunnelB = -1e9; next = '';
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      if (e.kind === 'tunnel' && e.end > s.dist - 40 && tunnelA < 0) { tunnelA = e.start; tunnelB = e.end; }
      if (e.kind === 'train' && i >= s.nextTrain && s.dist >= e.start) { s.nextTrain = i + 1; if (s.dist < e.start + 120) spawnTrain(); }
      if (e.kind === 'village' && s.dist > e.start && s.dist < e.end) s.place = e.name;
      if (!next && e.start > s.dist + 60) next = e.kind === 'village' ? e.name : ({ river: 'a river', viaduct: 'a viaduct', tunnel: 'a tunnel', forest: 'woods', coast: 'the sea', mountains: 'mountains', city: 'a city', train: 'a train' } as const)[e.kind];
      if (e.start > s.dist + 12000) break;
    }
  };
  // Trains that the friend's link skipped past do not all arrive at once.
  journey.extend(s.dist + 100);
  s.nextTrain = journey.events.filter((e) => e.start < s.dist).length;

  const step = (dt: number) => {
    s.time += dt; s.ride += dt;
    s.hour = wrapHour(s.hour + dt / 420);
    // lever and brakes
    if (s.lever < 0.03) {
      const left = s.station - s.dist;
      const want = left > 0.05 ? Math.min(TOP_SPEED, Math.sqrt(2 * BRAKE * left)) : 0;
      s.speed = Math.min(want, s.speed + BRAKE * dt);
      s.dist += Math.min(Math.max(left, 0), s.speed * dt);
    } else {
      const want = s.lever * TOP_SPEED;
      s.speed += Math.max(-9 * dt, Math.min(6 * dt, want - s.speed));
      s.dist += s.speed * dt;
    }
    readEvents();
    const m = WEATHER_MIX[s.weather], k = Math.min(1, dt * 0.9);
    s.cloud += (m[0] - s.cloud) * k; s.rain += (m[1] - s.rain) * k; s.snow += (m[2] - s.snow) * k; s.fog += (m[3] - s.fog) * k;
    s.cover += (m[2] - s.cover) * Math.min(1, dt * 0.22);
    s.frost += (m[2] * 0.62 - s.frost) * Math.min(1, dt * (m[2] ? 0.06 : 0.4));
    s.wet += (m[1] - s.wet) * Math.min(1, dt * (m[1] ? 0.8 : 0.25));
    s.flashT += dt; s.nextFlash -= dt;
    if (s.weather === 'Storm' && s.nextFlash <= 0 && !opts.reduced()) { s.flashT = 0; s.nextFlash = 4 + Math.random() * 7; sound.thunder(0.3 + Math.random() * 1.6); }
    s.flash = s.flashT < 0.6 ? Math.exp(-s.flashT * 9) + (s.flashT > 0.16 ? Math.exp(-(s.flashT - 0.16) * 12) * 0.7 : 0) : 0;
    if (s.passLen) { s.passX += s.passV * dt; if (s.passX + s.passLen < -6 * aspect) s.passLen = 0; }
    s.shake *= Math.exp(-dt * 3);
    s.inTunnel = s.dist > tunnelA && s.dist < tunnelB ? 1 : 0;
    rainStep(dt);
    evap += dt;
    if (evap > 0.35 && s.time < mistUntil) { evap = 0; mg.fillStyle = 'rgba(0,0,0,0.014)'; mg.fillRect(0, 0, mist.width, mist.height); mistDirty = true; }
  };

  const set3 = (u: WebGLUniformLocation | null, c: number[]) => {
    const g = (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) * (1 - 0.22 * s.rain), k = s.cloud * 0.55, lift = s.fog * 0.12 * (1 - light.night);
    gl.uniform3f(u, c[0] + (g - c[0]) * k + lift, c[1] + (g - c[1]) * k + lift, c[2] + (g * 1.05 - c[2]) * k + lift);
  };
  const unit = (n: number, t: WebGLTexture, u: WebGLUniformLocation | null) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, n); };

  const draw = (dt: number) => {
    if (!sw) return;
    gl.activeTexture(gl.TEXTURE0);
    stream();
    lightAt(s.hour, light);
    const reduced = opts.reduced(), body = skyBody(s.hour), via = (journey.sample(s.dist, cell), cell[6] / 255);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo); gl.viewport(0, 0, sw, sh);
    gl.useProgram(world.p); gl.bindVertexArray(empty);
    const u = world.u;
    gl.uniform2f(u.res, sw, sh); gl.uniform1f(u.dist, s.dist); gl.uniform1f(u.speed, reduced ? 0 : s.speed); gl.uniform1f(u.time, s.time);
    gl.uniform1f(u.horizon, HORIZON); gl.uniform1f(u.drop, via * 30); gl.uniform1f(u.flash, s.flash); gl.uniform1f(u.snowCover, s.cover);
    gl.uniform1f(u.rare, Math.min(1, Math.max(0, (s.ride - 300) / 20)));
    gl.uniform4f(u.wx, s.cloud, s.rain, s.snow, s.fog);
    set3(u.top, light.top); set3(u.horizonCol, light.horizon); set3(u.haze, light.haze); set3(u.meadow, light.meadow); set3(u.crop, light.crop); set3(u.shade, light.shade);
    gl.uniform3f(u.sunCol, light.sun[0], light.sun[1], light.sun[2]);
    gl.uniform3f(u.orb, body.x, body.y, body.day ? 1 : 0);
    gl.uniform1f(u.night, Math.min(1, light.night + s.rain * 0.2));
    gl.uniform2f(u.tunnel, tunnelA, tunnelB);
    gl.uniform2f(u.station, s.station, s.station > -1e8 ? 1 : 0);
    gl.uniform3f(u.pass, s.passX, s.passLen, s.passInk ? 1 : 0);
    unit(0, lineTex, u.line); unit(1, signTex, u.sign); unit(2, inkTex, u.ink);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    drawDrops(dt);
    gl.activeTexture(gl.TEXTURE0);
    if (mistDirty) { gl.bindTexture(gl.TEXTURE_2D, mistTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mist); mistDirty = false; }
    gl.bindTexture(gl.TEXTURE_2D, sceneTex); gl.generateMipmap(gl.TEXTURE_2D);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.useProgram(glass.p); gl.bindVertexArray(empty);
    const g = glass.u;
    gl.uniform2f(g.res, W, H); gl.uniform1f(g.time, s.time); gl.uniform1f(g.night, light.night); gl.uniform1f(g.inTunnel, s.inTunnel);
    gl.uniform1f(g.frost, s.frost); gl.uniform1f(g.wet, s.wet); gl.uniform1f(g.hazy, s.fog);
    gl.uniform1f(g.shake, reduced ? 0 : s.shake * Math.sin(s.time * 47) * 0.006 + (s.speed > 1 ? Math.max(0, Math.sin((s.dist / 25) * Math.PI * 2)) ** 24 * 0.0016 : 0));
    unit(0, sceneTex, g.scene); unit(1, heightTex, g.height); unit(2, mistTex, g.mist);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    orb.style.translate = `${(body.x * canvas.clientWidth).toFixed(1)}px ${(body.y * canvas.clientHeight).toFixed(1)}px`;
  };

  // ---- an earlier passenger, if nobody has touched the glass ----
  let touched = false, ghost = -2.4, ghostX = 0, ghostY = 0;
  const attract = (dt: number) => {
    if (touched) return;
    const before = ghost;
    ghost += dt;
    if (ghost < 0) return;
    const cx = 0.68, cy = 0.46;
    if (ghost < 0.9) { breathe(cx + Math.sin(ghost * 17) * 0.02, cy + Math.cos(ghost * 11) * 0.03, 0.09, 0.22 + ghost * 0.14); return; }
    // a little sun, drawn in one go: a ring, then five rays
    const t = ghost - 0.9;
    if (t < 3) {
      const ring = t < 1.5;
      let px: number, py: number;
      if (ring) { const a = (t / 1.5) * Math.PI * 2 - 1.5; px = cx + (Math.cos(a) * 0.07) / aspect; py = cy + Math.sin(a) * 0.07; }
      else { const n = Math.floor((t - 1.5) / 0.3), f = ((t - 1.5) % 0.3) / 0.3, a = n * 1.2566 - 1.57, d = 0.135 + f * 0.06; px = cx + (Math.cos(a) * d) / aspect; py = cy + Math.sin(a) * d; }
      const fresh = before < 0.9 || (!ring && Math.floor((t - 1.5) / 0.3) !== Math.floor((before - 2.4) / 0.3));
      if (!fresh) wipe(ghostX, ghostY, px, py, false);
      ghostX = px; ghostY = py;
    }
    if (ghost > 38) ghost = 0;
  };

  let raf = 0, last = 0, status = 1;
  const report = () => opts.onStatus({ hour: s.hour, km: s.dist / 1000, next, place: s.speed < 0.5 && s.lever < 0.03 ? s.stationName : s.place, stopped: s.speed < 0.5 && s.lever < 0.03, rare: s.ride > 300 });
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    attract(dt); step(dt); draw(dt);
    sound.update(s.speed, s.dist, s.rain, s.cloud, s.inTunnel, light.night, dt);
    if ((status += dt) > 0.25) { status = 0; report(); }
  };
  const start = () => { if (!raf && !opts.reduced() && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  /** One frame without the clock: the reduced-motion view. */
  const still = () => { readEvents(); s.inTunnel = s.dist > tunnelA && s.dist < tunnelB ? 1 : 0; draw(0); report(); };
  const redraw = () => { if (!raf) still(); };
  const settle = () => {
    const m = WEATHER_MIX[s.weather];
    [s.cloud, s.rain, s.snow, s.fog] = m; s.cover = m[2]; s.frost = m[2] * 0.62; s.wet = m[1]; s.flash = 0;
    count = 0; for (let i = 0; i < s.rain * 170; i++) add(Math.random() * aspect, Math.random(), 0.004 + Math.random() ** 3 * 0.016);
  };

  size(); settle(); readEvents(); stream();
  for (let i = 0; i < 40; i++) if (s.rain) rainStep(0.03);

  return {
    start, stop, redraw,
    resize() { size(); redraw(); },
    /** Reduced motion only: the next view down the line. */
    advance() { if (s.lever >= 0.03) s.dist += 700; s.time += 8; redraw(); },
    breathe(x: number, y: number, amount: number, radius?: number) { breathe(x, y, amount, radius); redraw(); },
    wipe(x0: number, y0: number, x1: number, y1: number) { wipe(x0, y0, x1, y1); redraw(); },
    wipeAll() { wipeAll(); redraw(); },
    fogged,
    touch() { if (!touched) { touched = true; if (ghost > 0) wipeAll(); } },
    setHour(h: number) { s.hour = wrapHour(h); redraw(); if (raf) status = 1; },
    addHour(d: number) { this.setHour(s.hour + d); },
    setWeather(w: Weather) { s.weather = w; if (w === 'Storm') s.nextFlash = 0.8; if (opts.reduced()) settle(); redraw(); },
    setLever(v: number) {
      const stopping = v < 0.03 && s.lever >= 0.03;
      s.lever = v;
      if (stopping) {
        s.station = s.dist + (opts.reduced() ? 0 : Math.max(24, (s.speed * s.speed) / (2 * BRAKE)));
        s.stationName = placeName(rng(opts.seed ^ Math.floor(s.station)));
        paintSign();
        sound.horn(0);
      }
      redraw();
    },
    link() { return `#s=${opts.seed}&k=${(s.dist / 1000).toFixed(2)}&h=${s.hour.toFixed(1)}&w=${s.weather.toLowerCase()}`; },
    /** The view through the glass, drawing and all, on a card. */
    postcard(done: (b: Blob | null, place: string) => void) {
      draw(0);
      const place = s.speed < 0.5 && s.stationName ? s.stationName : s.place;
      const c = document.createElement('canvas'), m = Math.round(W * 0.035);
      c.width = W + m * 2; c.height = H + m * 2 + Math.round(W * 0.11);
      const g = c.getContext('2d')!;
      g.fillStyle = '#F3E9D8'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(canvas, m, m);
      g.fillStyle = '#22303C'; g.textBaseline = 'alphabetic';
      g.font = `800 ${Math.round(W * 0.052)}px ${opts.font}`;
      g.fillText(`Greetings from ${place}`, m, H + m + Math.round(W * 0.073), W);
      g.font = `400 ${Math.round(W * 0.022)}px ${opts.font}`;
      g.fillText(`${clock(s.hour)}, ${s.weather.toLowerCase()}, line ${opts.seed}. ${place} is not a real place.`, m, H + m + Math.round(W * 0.11), W);
      c.toBlob((b) => done(b, place), 'image/png');
    },
    /** Self-timing for the builder: milliseconds for one full frame, GPU included. */
    bench(n = 30) {
      const one = new Uint8Array(4), t = performance.now();
      for (let i = 0; i < n; i++) { step(1 / 60); draw(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); }
      return (performance.now() - t) / n;
    },
    dispose() {
      stop();
      // not loseContext(): React runs effects twice in development and the canvas would come back dead
      for (const t of [sceneTex, heightTex, lineTex, signTex, mistTex, inkTex]) gl.deleteTexture(t);
      for (const q of [world, glass, dropProg, fade]) gl.deleteProgram(q.p);
      gl.deleteFramebuffer(sceneFbo); gl.deleteFramebuffer(heightFbo); gl.deleteBuffer(buf); gl.deleteVertexArray(vao); gl.deleteVertexArray(empty);
    },
  };
}
export type Ride = NonNullable<ReturnType<typeof createRide>>;
