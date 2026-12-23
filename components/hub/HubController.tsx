'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { PLACES, ROUTE_KM, ROUTE_STOP, coords, greatCircleKm, km, placeIndex } from '@/content/path';
import { emit, flyTo, holdWhileScrolling, live, on, type World } from '@/components/stage/bridge';
import { reducedMotion } from '@/lib/prefs';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

type Line = [bold: string, rest?: string, flag?: readonly [string, string, string]];
function writeHud(lines: Line[]) {
  const hud = document.getElementById('hud');
  if (!hud) return;
  hud.replaceChildren(...lines.flatMap(([b, rest, flag], i) => {
    const nodes: Node[] = [];
    if (i > 0) nodes.push(document.createElement('br'));
    if (flag) {
      const bar = document.createElement('span');
      bar.className = 'flagbar';
      bar.setAttribute('aria-hidden', 'true');
      bar.style.marginRight = '8px';
      flag.forEach((c) => { const s = document.createElement('i'); s.style.backgroundColor = c; bar.appendChild(s); });
      nodes.push(bar);
    }
    if (b) { const el = document.createElement('b'); el.textContent = b; nodes.push(el); }
    if (rest) nodes.push(document.createTextNode((b ? ' ' : '') + rest));
    return nodes;
  }));
  hud.classList.toggle('on', lines.length > 0);
}

/**
 * Scroll and pointer wiring for the hub. Writes scene intents to the bridge and keeps
 * body[data-world], the rail and the HUD in step. Works with or without WebGL.
 */
export function HubController() {
  useGSAP(() => {
    const reduced = reducedMotion();
    const sections = [...document.querySelectorAll<HTMLElement>('main section[data-stage]')];
    const work = document.getElementById('work');
    const rows = [...document.querySelectorAll<HTMLElement>('.row[data-proj]')];
    const rail = [...document.querySelectorAll<HTMLAnchorElement>('.rail a')];

    const renderHud = () => {
      if (live.world === 'path') {
        const p = PLACES[live.city];
        const lines: Line[] = [[`${p.name}, ${p.country}`, coords(p), p.flag], ['', p.when]];
        if (p.tier === 'anchor') lines.push(['', `route so far ${km(ROUTE_KM[ROUTE_STOP[p.id]] ?? 0)} km`]);
        else if (p.parent) {
          const par = PLACES[placeIndex(p.parent)];
          lines.push(['', `field trip, ${km(greatCircleKm(par, p))} km from ${par.name}`]);
        }
        writeHud(lines);
      } else if (live.world === 'work' && work && work.getBoundingClientRect().top < window.innerHeight * 0.5) {
        const row = rows.find((r) => Number(r.dataset.proj) === live.proj);
        writeHud(row ? [[row.dataset.title ?? ''], ['', row.dataset.terrain ?? '']] : [['', 'Pick a project']]);
      } else writeHud([]);
    };

    const setWorld = (sec: HTMLElement) => {
      const world = (sec.dataset.world ?? 'about') as World;
      document.body.dataset.world = world;
      live.world = world;
      rail.forEach((a) => a.classList.toggle('on', a.dataset.for === sec.id));
      renderHud();
    };

    const measure = () => {
      const vh = window.innerHeight;
      let goal = 0;
      for (let s = 1; s < sections.length; s++) goal += clamp01((vh * 0.95 - sections[s].getBoundingClientRect().top) / (vh * 0.65));
      live.goalP = goal;
      const cur = sections[Math.min(sections.length - 1, Math.round(goal))];
      const stage = vh * 0.4;
      live.seen = cur ? clamp01((cur.getBoundingClientRect().top + stage) / stage) : 1;
      const side = document.querySelector('#side > .col'); // the toys, not the shelf below them
      if (side) { const r = side.getBoundingClientRect(); live.sideT = clamp01((vh * 0.6 - r.top) / (r.height * 0.8)); }
    };

    const setProj = (n: number) => {
      live.proj = n;
      rows.forEach((r) => r.classList.toggle('live', Number(r.dataset.proj) === n));
      document.querySelectorAll('[data-jump]').forEach((e) => e.classList.toggle('on', Number((e as HTMLElement).dataset.jump) === n));
      if (n >= 0) document.body.dataset.proj = String(n); else delete document.body.dataset.proj;
      emit('hud');
    };

    // worlds
    sections.forEach((sec) => ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => { if (self.isActive) setWorld(sec); },
    }));
    if (rail[0] && !rail.some((a) => a.classList.contains('on'))) rail[0].classList.add('on');

    // reveals. While the opening sequence plays (components/chrome/Intro.tsx), the first section's
    // entrance waits, set at its start pose, and rises as the particles let go of the heading. The
    // heading's name itself never moves: the particles land exactly on it. If the sequence already
    // finished before this mounted, the first section is simply left where it is.
    const introPlayed = !!document.querySelector('.intro[data-play]');
    const introPending = introPlayed && document.documentElement.dataset.intro !== 'done';
    const held: gsap.core.Tween[] = [];
    const rise = (el: Element, delay: number) => {
      const tw = gsap.from(el, { y: 36, duration: 1.1, delay, ease: 'expo.out', paused: introPending });
      if (introPending) held.push(tw);
    };
    if (!reduced) sections.forEach((sec, i) => sec.querySelectorAll<HTMLElement>('.rv').forEach((el, j) => {
      if (i === 0) {
        if (introPlayed && !introPending) return;
        const name = introPlayed ? el.querySelector('.hero-name') : null;
        if (name) [...(name.parentElement?.children ?? [])].forEach((c) => { if (c !== name) rise(c, 0.15 + j * 0.08); });
        else rise(el, 0.15 + j * 0.08);
      } else gsap.from(el, { y: 44, autoAlpha: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
    }));
    const releaseIntro = () => { held.splice(0).forEach((tw) => tw.play()); };
    if (introPending) {
      window.addEventListener('intro:reveal', releaseIntro);
      window.addEventListener('intro:done', releaseIntro);
    }

    // Path stops fly the globe as they scroll past
    document.querySelectorAll<HTMLElement>('.stop[data-place]').forEach((st) => ScrollTrigger.create({
      trigger: st, start: 'top 60%', end: 'bottom 60%',
      onToggle: (self) => { if (self.isActive) flyTo(placeIndex(st.dataset.place ?? ''), 'scroll'); },
    }));

    // Work: scrolling walks through the projects one at a time
    rows.forEach((row) => {
      const n = Number(row.dataset.proj);
      ScrollTrigger.create({
        trigger: row, start: 'top 58%', end: 'bottom 58%',
        onToggle: (self) => { if (self.isActive) setProj(n); else if (live.proj === n) setProj(-1); },
      });
    });
    const jumps = [...document.querySelectorAll<HTMLElement>('[data-jump]')], cleanups: (() => void)[] = [];
    jumps.forEach((el) => {
      const n = Number(el.dataset.jump), over = (e: PointerEvent) => { if (e.pointerType === 'mouse') setProj(n); }, focus = () => setProj(n), out = () => { if (window.scrollY + window.innerHeight * 0.58 < (rows[0]?.getBoundingClientRect().top ?? 0) + window.scrollY) setProj(-1); };
      el.addEventListener('pointerenter', over); el.addEventListener('focus', focus); el.addEventListener('pointerleave', out);
      cleanups.push(() => { el.removeEventListener('pointerenter', over); el.removeEventListener('focus', focus); el.removeEventListener('pointerleave', out); });
    });

    // globe pins: a click scrolls to that place in whichever Path view is showing
    const offPin = on('pinClick', (i) => {
      const el = [...document.querySelectorAll<HTMLElement>(`[data-place-target="${PLACES[i].id}"]`)].find((x) => x.getClientRects().length > 0);
      flyTo(i);
      if (el) { el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' }); el.focus({ preventScroll: true }); }
    });
    const offHud = on('hud', renderHud);

    const onScroll = () => { holdWhileScrolling(); measure(); if (live.world === 'work') renderHud(); };
    const onLayout = () => { ScrollTrigger.refresh(); measure(); };
    // Hide top-left brand while the hero <h1> name is on screen so the name never doubles up
    const heroEl = document.querySelector<HTMLElement>('#about .hero-name');
    const syncHeroFlag = () => {
      if (!heroEl) { delete document.body.dataset.hero; return; }
      const r = heroEl.getBoundingClientRect();
      document.body.dataset.hero = r.bottom > 56 && r.top < window.innerHeight ? '1' : '0';
    };
    syncHeroFlag();
    const heroIo = heroEl ? new IntersectionObserver((entries) => {
      const e = entries[0];
      document.body.dataset.hero = e && e.isIntersecting ? '1' : '0';
    }, { threshold: 0.05 }) : null;
    if (heroEl && heroIo) heroIo.observe(heroEl);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('hub:layout', onLayout);
    measure();
    live.p = live.goalP;
    emit('hud');

    return () => {
      cleanups.forEach((f) => f());
      offPin(); offHud();
      heroIo?.disconnect();
      delete document.body.dataset.hero;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      window.removeEventListener('hub:layout', onLayout);
      window.removeEventListener('intro:reveal', releaseIntro);
      window.removeEventListener('intro:done', releaseIntro);
      writeHud([]);
      rail.forEach((a) => a.classList.remove('on'));
      delete document.body.dataset.thread; delete document.body.dataset.proj;
      document.body.dataset.world = 'about';
      live.world = 'about'; live.proj = -1; live.thread = 'all';
    };
  });
  return null;
}
