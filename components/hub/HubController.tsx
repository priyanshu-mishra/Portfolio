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
    const zones = [...document.querySelectorAll<HTMLElement>('main > section[data-world]')]; // the stage's sections, and the kit
    const work = document.getElementById('work'), track = document.querySelector<HTMLElement>('.work-track');
    const rows = [...document.querySelectorAll<HTMLElement>('.row[data-proj]')];
    const bar = document.querySelector<HTMLElement>('header.bar'), hudEl = document.getElementById('hud');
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
      } else if (live.world === 'work' && work && work.getBoundingClientRect().top < window.innerHeight * 0.5 && (track?.getBoundingClientRect().bottom ?? 0) > window.innerHeight * 0.9) {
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
      // the globe is wound over nearly a whole screen, while the night comes up behind it; the other changes are quicker
      const tops = sections.map((s) => s.getBoundingClientRect().top);
      for (let s = 1; s < sections.length; s++) goal += clamp01((vh * 0.95 - tops[s]) / (vh * (s === 1 ? 0.9 : 0.65)));
      // the header and the HUD take the colours of the section they are over
      const over = (y: number) => { return zones.findLast((z) => z.getBoundingClientRect().top < y)?.dataset.world ?? 'about'; };
      if (bar) bar.dataset.world = over(34);
      if (hudEl) hudEl.dataset.world = over(vh - 70);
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
      if (n >= 0) document.body.dataset.proj = String(n); else delete document.body.dataset.proj;
      emit('hud');
    };

    // worlds
    sections.forEach((sec) => ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => { if (self.isActive) setWorld(sec); },
    }));
    const kit = document.getElementById('kit'); // not one of the stage's worlds: only the rail changes
    if (kit) ScrollTrigger.create({ trigger: kit, start: 'top 55%', end: 'bottom 55%', onToggle: (self) => { if (self.isActive) rail.forEach((a) => a.classList.toggle('on', a.dataset.for === 'kit')); else rail.forEach((a) => a.classList.toggle('on', a.dataset.for === (self.direction > 0 ? 'contact' : 'side'))); } });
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
      } else gsap.from(el, { y: 44, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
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

    // Work, wide screens: the list is pinned and each stretch of scroll opens the next project. Pointing at another one
    // shows its scene without moving the list. Phones: each project is a stretch of the page.
    const pinned = window.matchMedia('(min-width: 861px)'), list = document.querySelector<HTMLElement>('.projs');
    let opened = -2, hovered = -1;
    const lead = 0.6; // the first stretch, in parts of one project, belongs to the heading and the braid
    const turn = () => {
      if (!track) return;
      const r = track.getBoundingClientRect(), vh = window.innerHeight; let i = -1;
      if (pinned.matches) { const run = r.height - vh; if (r.top < vh * 0.5 && r.bottom > vh * 0.45) i = Math.max(-1, Math.min(rows.length - 1, Math.floor((-r.top / run) * (rows.length + lead) - lead))); }
      else if (r.bottom > vh * 0.3) i = rows.findLastIndex((x) => x.getBoundingClientRect().top < vh * 0.72); // a project keeps its scene until the next one takes over
      if (i === opened) return;
      opened = i;
      rows.forEach((x, k) => { x.classList.toggle('open', k === i); x.classList.toggle('past', k < i); });
      if (hovered < 0) setProj(i < 0 ? -1 : Number(rows[i].dataset.proj));
    };
    const drawn = new ResizeObserver(() => { // the lit part of the thread ends at the open project's knot
      if (list) list.style.setProperty('--run', `${opened < 0 ? 0 : rows[opened].getBoundingClientRect().top - list.getBoundingClientRect().top + 16}px`);
    });
    rows.forEach((x) => drawn.observe(x));
    const goProj = (i: number, smooth: boolean) => {
      if (!track || i < 0) return;
      if (!pinned.matches) { rows[i].scrollIntoView(); return; }
      window.scrollTo({ top: track.getBoundingClientRect().top + window.scrollY + ((i + lead + 0.4) / (rows.length + lead)) * (track.offsetHeight - window.innerHeight), behavior: smooth && !reduced ? 'smooth' : 'instant' });
    };
    const fromHash = () => { const m = /^#work-([\w-]+)$/.exec(window.location.hash); if (m) requestAnimationFrame(() => goProj(rows.findIndex((x) => x.parentElement?.id === `work-${m[1]}`), false)); };
    const cleanups: (() => void)[] = [];
    rows.forEach((el, i) => {
      const n = Number(el.dataset.proj), over = (e: PointerEvent) => { if (e.pointerType === 'mouse' && pinned.matches) { hovered = n; setProj(n); } }, focus = () => { if (el.matches(':focus-visible') && i !== opened) goProj(i, false); }, out = () => { if (hovered < 0) return; hovered = -1; setProj(opened < 0 ? -1 : Number(rows[opened].dataset.proj)); };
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

    const onScroll = () => { holdWhileScrolling(); measure(); turn(); if (live.world === 'work') renderHud(); };
    const onLayout = () => { ScrollTrigger.refresh(); measure(); turn(); };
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
    window.addEventListener('resize', turn);
    window.addEventListener('hashchange', fromHash);
    turn(); fromHash();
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
      window.removeEventListener('resize', turn);
      window.removeEventListener('hashchange', fromHash);
      drawn.disconnect();
      window.removeEventListener('hub:layout', onLayout);
      window.removeEventListener('intro:reveal', releaseIntro);
      window.removeEventListener('intro:done', releaseIntro);
      writeHud([]);
      if (bar) delete bar.dataset.world;
      if (hudEl) delete hudEl.dataset.world;
      rail.forEach((a) => a.classList.remove('on'));
      delete document.body.dataset.thread; delete document.body.dataset.proj;
      document.body.dataset.world = 'about';
      live.world = 'about'; live.proj = -1; live.thread = 'all';
    };
  });
  return null;
}
