/** The match around the fight, outside React: the 60 Hz loop, the players' hands, rounds, ladder and report. */
import { Brain, LEVELS, Model, readout, type Habit, type Level } from './ai';
import { Sound } from './audio';
import { MOVES, STYLES, STYLE_IDS, type MoveId, type StyleId } from './data';
import { context, idleInput, newWorld, step, type Input, type Press, type World } from './logic';
import { Scene, type View } from './scene';

export type Kind = 'quick' | 'ladder' | 'versus' | 'training' | 'mirror';
export type Mode = 'attract' | 'fight' | 'ko' | 'read';
export type Button = 'left' | 'right' | 'up' | 'down' | 'guard' | 'power' | 'punch' | 'kick' | 'grab' | 'step';
export type Dummy = 'stands' | 'guards' | 'crouches' | 'fights';
export interface Setup { style: StyleId; rival: StyleId; level: Level['id'] }
export interface Report { who: string; habits: Habit[]; score: string; note: string }
export interface Panel { title: string; lines: string[]; reports: Report[]; over: boolean; next: string }
export interface Info { kind: Kind; you: string; it: string }

const STORE = 'tells:model';
const WORD = ['one', 'two', 'three'];
/** Solo keys, then the two halves of a shared keyboard. */
export const KEYS_SOLO: Record<string, Button> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyJ: 'punch', KeyK: 'kick', KeyL: 'grab', KeyI: 'power', KeyE: 'step', Space: 'guard' };
export const KEYS_TWO: Record<string, [0 | 1, Button]> = {
  KeyA: [0, 'left'], KeyD: [0, 'right'], KeyW: [0, 'up'], KeyS: [0, 'down'], KeyF: [0, 'punch'], KeyG: [0, 'kick'], KeyH: [0, 'grab'], KeyT: [0, 'power'], KeyR: [0, 'guard'], KeyE: [0, 'step'],
  ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'up'], ArrowDown: [1, 'down'], KeyK: [1, 'punch'], KeyL: [1, 'kick'], Semicolon: [1, 'grab'], KeyO: [1, 'power'], KeyI: [1, 'guard'], KeyP: [1, 'step'],
};
/* standard-mapping gamepad */
const PAD: Record<number, Button> = { 0: 'kick', 1: 'grab', 2: 'punch', 3: 'power', 4: 'step', 5: 'guard', 6: 'step', 7: 'guard', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };

/** One person's hands: what is held, and what has been pressed but not yet read. */
class Hand {
  held = new Set<Button>();
  private queue: Press[] = [];
  private tapped: Partial<Record<Button, number>> = {};
  private inp = idleInput();
  down(k: Button, tick: number, face: 1 | -1) {
    this.held.add(k);
    if (k === 'punch' || k === 'kick' || k === 'grab' || k === 'step') this.queue.push(k);
    else if (k === 'up') this.queue.push('slip');
    else if (k === 'left' || k === 'right') {
      if (tick - (this.tapped[k] ?? -99) < 15) this.queue.push((k === 'right') === (face === 1) ? 'dashF' : 'dashB');
      this.tapped[k] = tick;
    }
  }
  up(k: Button) { this.held.delete(k); }
  clear() { this.held.clear(); this.queue.length = 0; }
  read(): Input {
    const h = this.held, i = this.inp;
    i.x = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
    i.up = h.has('up'); i.down = h.has('down'); i.guard = h.has('guard'); i.power = h.has('power'); i.press = this.queue.shift() ?? null;
    return i;
  }
}

export interface Ui {
  mode: (m: Mode) => void; panel: (p: Panel | null) => void; say: (s: string) => void; info: (i: Info) => void;
  lab: (move: MoveId | null, combo: string) => void; sound: (on: boolean) => void;
}

export function createGame(canvas: HTMLCanvasElement, hud: HTMLElement, fonts: { small: string; display: string }, reduced: boolean, ui: Ui) {
  const scene = new Scene(canvas), sound = new Sound(), you = new Model(), them = new Model(), ghostA = new Model(), ghostB = new Model();
  const el = (k: string) => hud.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
  const bar = [0, 1].map((i) => ({ hp: el(`hp${i}`), stam: el(`st${i}`), guard: el(`gd${i}`), pips: el(`pips${i}`) }));
  const clock = el('time'), banner = el('banner');
  const hands = [new Hand(), new Hand()];
  let setup: Setup = { style: 'boxer', rival: 'kickboxer', level: 'fair' };
  let kind: Kind = 'quick', dummy: Dummy = 'stands', rung = 0;
  let brains: [Brain, Brain] = [new Brain(ghostA, 5), new Brain(ghostB, 9)];
  let w: World = newWorld('boxer', 'kickboxer'), mode: Mode = 'attract';
  let round = 0, wins = [0, 0], ticks = 0, intro = 0, koAt = 0, paused = false, soundOn = false, muted = false, seed = 1, fooled = 0, hitboxes = false;
  let expected = { act: 0, sure: 0 }, raf = 0, last = 0, acc = 0, mark = [0, 0], showcase = 0;
  const padWas: boolean[] = [];
  const view: View = { round: 0, fighting: false, title: 1, reduced, winner: -1, act: 0, sure: 0, shadowOn: false, hitboxes: false, font: fonts.small, display: fonts.display };

  try { you.load(JSON.parse(localStorage.getItem(STORE) ?? 'null')); } catch { /* nothing kept */ }
  const remember = () => { try { if (localStorage.getItem(STORE) !== null) localStorage.setItem(STORE, JSON.stringify(you.save())); } catch { /* full or private */ } };
  const level = (id: Level['id']) => LEVELS.find((l) => l.id === id)!;
  /** The ladder: the other three styles, your own style, then your own habits. */
  const ladder = () => [...STYLE_IDS.filter((s) => s !== setup.style), setup.style, setup.style].map((s, i) => ({ style: s, level: LEVELS[Math.min(2, Math.floor((i + 1) / 2))].id, mirror: i === 4 }));

  const flag = (text: string) => { banner.textContent = text; banner.dataset.on = text ? 'yes' : 'no'; };

  const newRound = () => {
    koAt = 0; view.winner = -1; hands[0].clear(); hands[1].clear(); scene.clear();
    mark = [you.log.length, them.log.length];
    if (mode === 'attract') {
      const a = STYLE_IDS[showcase % 4], b = STYLE_IDS[(showcase + 1 + (showcase >> 2)) % 4]; showcase++;
      w = newWorld(a, b);
      brains = [new Brain(ghostA, ++seed * 17), new Brain(ghostB, seed * 23)];
      return;
    }
    const step5 = kind === 'ladder' ? ladder()[rung] : null;
    w = newWorld(setup.style, step5?.style ?? setup.rival);
    w.training = kind === 'training';
    const b = new Brain(you, ++seed * 31, level(step5?.level ?? setup.level));
    b.mirror = kind === 'mirror' || !!step5?.mirror;
    brains[1] = b;
    ui.info({ kind, you: kind === 'versus' ? `Player one, ${STYLES[w.f[0].style].fighter}` : 'You', it: kind === 'versus' ? `Player two, ${STYLES[w.f[1].style].fighter}` : b.mirror ? 'Your habits' : `${STYLES[w.f[1].style].fighter}, ${STYLES[w.f[1].style].name.toLowerCase()}` });
    if (kind === 'training') { intro = 0; flag(''); return; }
    intro = 70; flag(`Round ${WORD[round]}`); ui.say(`Round ${WORD[round]}.`);
    sound.play('bell');
  };

  const begin = () => { mode = 'fight'; ui.mode(mode); ui.panel(null); newRound(); };
  const wake = () => { if (!muted && !soundOn) { soundOn = true; sound.on(); ui.sound(true); } };

  const finish = () => {
    const winner = w.winner;
    if (winner >= 0) wins[winner]++;
    remember();
    const over = wins[0] === 2 || wins[1] === 2 || round === 2;
    const two = kind === 'versus';
    const who = (i: number) => (i ? (two ? 'Player two' : 'It') : two ? 'Player one' : 'You');
    const title = !over ? (winner < 0 ? 'Level' : two ? `${who(winner)}’s round` : winner === 0 ? 'Your round' : 'Its round')
      : wins[0] === wins[1] ? 'A drawn match' : two ? `${who(wins[0] > wins[1] ? 0 : 1)} takes it` : wins[0] > wins[1] ? (brains[1].mirror ? 'You beat your own habits' : 'You took the match') : brains[1].mirror ? 'Your habits took it' : 'It took the match';
    const report = (m: Model, from: number, name: string): Report => ({ who: name, ...readout(m.log.slice(from)) });
    const reports = two ? [report(you, mark[0], 'Player one’s tells'), report(them, mark[1], 'Player two’s tells')] : [report(you, mark[0], over ? 'Your tells' : 'What it noticed')];
    const lines: string[] = [];
    if (!two && fooled) lines.push(`You fooled it ${fooled} ${fooled === 1 ? 'time' : 'times'}: it was fairly sure, and you did something else.`);
    let next = over ? 'Rematch' : 'Next round';
    if (kind === 'ladder' && over) {
      const won = wins[0] > wins[1], top = won && rung === ladder().length - 1;
      lines.unshift(top ? 'That was the top of the ladder.' : won ? `Rung ${rung + 1} of 5 cleared.` : `Rung ${rung + 1} of 5. Have another go.`);
      next = top ? 'Climb again' : won ? 'Next opponent' : 'Try again';
    }
    mode = 'read'; ui.mode(mode); hands[0].clear(); hands[1].clear(); flag('');
    ui.panel({ title, lines, reports, over, next });
  };

  const down = (p: 0 | 1, k: Button) => { if (paused || mode === 'read' || mode === 'attract') return; hands[p].down(k, ticks, w.f[p].face); };
  const up = (p: 0 | 1, k: Button) => hands[p].up(k);

  const gamepad = () => {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    for (let n = 0, p = 0; n < pads.length && p < 2; n++) {
      const g = pads[n];
      if (!g) continue;
      for (const [index, k] of Object.entries(PAD)) {
        const i = +index, key = p * 32 + i;
        const stick = i === 14 ? g.axes[0] < -0.5 : i === 15 ? g.axes[0] > 0.5 : i === 12 ? g.axes[1] < -0.6 : i === 13 ? g.axes[1] > 0.6 : false;
        const on = !!g.buttons[i]?.pressed || stick;
        if (on !== !!padWas[key]) { padWas[key] = on; if (on) down(p as 0 | 1, k); else up(p as 0 | 1, k); }
      }
      p++;
    }
  };

  const tick = () => {
    ticks++;
    gamepad();
    const slow = mode === 'ko' && !reduced && ticks - koAt < 100;
    if (intro > 0 && !--intro) flag('');
    if (mode !== 'read' && !(slow && ticks % 4) && !(reduced && mode === 'attract')) {
      const freeze = intro > 22;
      const a = mode === 'attract' ? brains[0].think(w, 0) : freeze || mode === 'ko' ? idleInput() : hands[0].read();
      let b: Input;
      if (mode === 'attract') b = brains[1].think(w, 1);
      else if (freeze || mode === 'ko') b = idleInput();
      else if (kind === 'versus') b = hands[1].read();
      else if (kind === 'training' && dummy !== 'fights') { b = idleInput(); b.guard = dummy === 'guards'; b.down = dummy === 'crouches'; }
      else b = brains[1].think(w, 1);
      step(w, a, b);
      scene.events(w, reduced);
      for (const e of w.ev) {
        if (e.type === 'act') {
          if (mode === 'attract') (e.who ? ghostB : ghostA).learn(e.ctx!, e.act, e.move);
          else if (e.who === 0) {
            if (expected.sure > 0.3 && expected.act !== e.act) fooled++;
            you.learn(e.ctx!, e.act, e.move);
            if (kind === 'training' && e.move) ui.lab(e.move, '');
          } else if (kind === 'versus') them.learn(e.ctx!, e.act, e.move);
          continue;
        }
        if (mode === 'attract') continue;
        const big = (e.power || 0) > 0.6, fam = e.move ? MOVES[e.move].fam : 'punch';
        if (e.type === 'swing') sound.play('whoosh', e.power);
        else if (e.type === 'hit') { sound.play(fam === 'kick' || fam === 'close' ? 'kick' : 'punch', e.power); if (big) sound.play('crowd', e.power); }
        else if (e.type === 'grab' || e.type === 'escape') sound.play('block', 1);
        else if (e.type === 'evade') sound.play('whoosh', 0.9);
        else if (e.type === 'ko') { sound.play('ko'); sound.play('crowd', 2); }
        else { sound.play(e.type, e.power); if (e.type === 'slam' || e.type === 'parry') sound.play('crowd', 0.9); }
        if (e.note) ui.say(e.note);
        if (kind === 'training' && e.who === 0 && e.type === 'hit' && w.f[1].combo) ui.lab(e.move, `${w.f[1].combo} ${w.f[1].combo === 1 ? 'hit' : 'hits'}, ${w.f[1].comboDmg.toFixed(1)} damage`);
      }
      if (kind === 'training' && mode === 'fight' && w.f[1].state === 'free') { w.f[1].hp = w.f[1].max; w.f[0].hp = w.f[0].max; }
      if (w.over && !koAt) {
        koAt = ticks; view.winner = w.winner;
        if (mode !== 'attract') {
          mode = 'ko'; ui.mode(mode);
          flag(w.f[0].hp > 0 && w.f[1].hp > 0 ? 'Time' : 'Down');
          ui.say(w.winner === 0 ? 'Round to you.' : w.winner === 1 ? 'Round to the other side.' : 'The round is level.');
        }
      }
    }
    if (koAt && ticks - koAt > 190) { koAt = 0; flag(''); if (mode === 'attract') newRound(); else finish(); }
    // what it thinks you are about to do, a few times a second
    if (ticks % 6 === 0) expected = mode === 'attract' ? ghostA.guess(context(w, 0)) : you.guess(context(w, 0));
    view.act = expected.act; view.sure += (expected.sure - view.sure) * 0.1;
    view.fighting = mode !== 'attract';
    view.round = mode === 'attract' || kind === 'training' ? 0 : round;
    view.title += ((mode === 'attract' ? 1 : 0) - view.title) * (reduced ? 1 : 0.07);
    view.shadowOn = mode === 'fight' && kind !== 'versus' && !brains[1].mirror && !(kind === 'training' && dummy !== 'fights');
    view.hitboxes = hitboxes && kind === 'training' && mode === 'fight';
    if (mode !== 'read') scene.update(w, view);
    if (soundOn && mode === 'fight' && kind !== 'training') sound.bed(1 - Math.min(w.f[0].hp / w.f[0].max, w.f[1].hp / w.f[1].max));
  };

  const paint = () => {
    scene.draw(w, view);
    for (let i = 0; i < 2; i++) {
      const f = w.f[i], b = bar[i];
      b.hp.style.transform = `scaleX(${f.hp / f.max})`;
      b.stam.style.transform = `scaleX(${f.stam / 100})`;
      b.guard.style.transform = `scaleX(${f.guardHp / 100})`;
      b.pips.dataset.won = String(wins[i]);
    }
    const secs = kind === 'training' && mode !== 'attract' ? '∞' : String(Math.ceil(w.time / 60));
    if (clock.textContent !== secs) clock.textContent = secs;
    const night = scene.night ? 'yes' : 'no';
    if (hud.parentElement!.dataset.night !== night) hud.parentElement!.dataset.night = night;
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    acc += Math.min(100, now - (last || now)); last = now;
    if (paused || document.hidden) { acc = 0; return; }
    let n = 0;
    while (acc >= 1000 / 60 && n < 5) { tick(); acc -= 1000 / 60; n++; }
    if (n) paint();
  };

  const ro = new ResizeObserver(() => { scene.resize(); scene.update(w, view); paint(); });
  ro.observe(canvas);
  scene.resize();
  newRound();
  // one exchange already under way, so the first frame is mid-fight
  for (let i = 0; i < 70; i++) tick();
  if (reduced) { w = newWorld('boxer', 'kickboxer'); for (let i = 0; i < 40; i++) scene.update(w, view); }
  paint();
  raf = requestAnimationFrame(loop);

  return {
    down, up,
    start(k: Kind, s: Setup) { setup = s; kind = k; rung = 0; round = 0; wins = [0, 0]; fooled = 0; them.reset(); if (k === 'versus') { you.reset(); } wake(); begin(); },
    next() {
      const over = wins[0] === 2 || wins[1] === 2 || round === 2;
      if (!over) round++;
      else {
        if (kind === 'ladder' && wins[0] > wins[1]) rung = (rung + 1) % ladder().length;
        round = 0; wins = [0, 0]; fooled = 0;
      }
      begin();
    },
    mirror() { kind = 'mirror'; round = 0; wins = [0, 0]; fooled = 0; begin(); },
    quit() { mode = 'attract'; ui.mode(mode); ui.panel(null); flag(''); try { you.reset(); you.load(JSON.parse(localStorage.getItem(STORE) ?? 'null')); } catch { /* nothing kept */ } wins = [0, 0]; newRound(); },
    setDummy(d: Dummy) { dummy = d; },
    setHitboxes(on: boolean) { hitboxes = on; },
    setPaused(p: boolean) { paused = p; hands[0].clear(); hands[1].clear(); if (p || !soundOn) sound.off(); else sound.on(); },
    setSound(on: boolean) { soundOn = on; muted = !on; if (on) { sound.on(); sound.play('bell'); } else sound.off(); },
    setRemember(on: boolean) { try { if (on) localStorage.setItem(STORE, JSON.stringify(you.save())); else localStorage.removeItem(STORE); } catch { /* private mode */ } },
    forget() { you.reset(); mark = [0, 0]; fooled = 0; view.sure = 0; expected = { act: 0, sure: 0 }; remember(); },
    card(panel: Panel) {
      const c = document.createElement('canvas'), x = c.getContext('2d')!;
      c.width = 1080; c.height = 1350;
      x.fillStyle = '#140A06'; x.fillRect(0, 0, 1080, 1350);
      const k = Math.max(1080 / canvas.width, 660 / canvas.height);
      x.save(); x.beginPath(); x.rect(0, 0, 1080, 660); x.clip();
      x.drawImage(canvas, (1080 - canvas.width * k) / 2, (660 - canvas.height * k) / 2, canvas.width * k, canvas.height * k);
      x.restore();
      x.fillStyle = '#FF6A1A'; x.font = `400 130px ${fonts.display}`; x.fillText('Tells', 64, 800);
      let y = 866;
      const para = (text: string, colour: string, size: number) => {
        x.fillStyle = colour; x.font = `600 ${size}px ${fonts.small}`;
        let row = '';
        for (const word of text.split(' ')) { if (x.measureText(`${row} ${word}`).width > 950) { x.fillText(row, 64, y); y += size * 1.3; row = word; } else row = row ? `${row} ${word}` : word; }
        x.fillText(row, 64, y); y += size * 1.7;
      };
      for (const r of panel.reports) {
        for (const h of r.habits) if (y < 1220) { para(h.noticed, '#FFF1DC', 34); para(h.counter, '#FF9A55', 28); }
        if (r.note) para(r.note, '#FFF1DC', 34);
        if (r.score && y < 1320) para(r.score, '#FFF1DC', 28);
      }
      c.toBlob((b) => {
        if (!b) return;
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'tells.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); sound.close(); },
  };
}
export type Game = ReturnType<typeof createGame>;
