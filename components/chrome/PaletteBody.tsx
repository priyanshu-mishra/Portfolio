'use client';

import { useState } from 'react';
import { Command } from 'cmdk';
import { PLACES } from '@/content/path';
import { ROOMS } from '@/content/rooms';
import { SIDE_ROOMS } from '@/content/side';
import { hasCv, site } from '@/content/site';
import { live } from '@/components/stage/bridge';
import { SOUND_CHANGE, reducedMotion, setWorkPalette, soundEnabled, toggleDebug, toggleReducedMotion, toggleSound } from '@/lib/prefs';
import type { PaletteNote, PaletteProject } from './Palette';

const SECTIONS = [
  { label: 'About', id: 'about' },
  { label: 'Path: work and study', id: 'path' },
  { label: 'Work', id: 'work' },
  { label: 'Side quests', id: 'side' },
  { label: 'Kit', id: 'kit', more: 'tools stack libraries camera laptop phone setup uses gear' },
  { label: 'Contact', id: 'contact', more: 'email hire hiring job reach linkedin' },
];

interface Props {
  projects: PaletteProject[];
  notes: PaletteNote[];
  goSection: (id: string) => void;
  goPlace: (index: number) => void;
  goHref: (href: string) => void;
  close: () => void;
}

/** Every word typed must start a word of the entry; an entry that begins with it comes first. */
const match = (value: string, search: string) => {
  const v = value.toLowerCase(), q = search.toLowerCase().trim().split(/\s+/);
  if (!q.every((w) => ` ${v}`.split(/[^\p{L}\p{N}]+/u).some((x) => x.startsWith(w.replace(/[^\p{L}\p{N}]/gu, ''))))) return 0;
  return v.startsWith(q[0]) ? 1 : 0.5;
};

/** The cmdk list, loaded on first open so it stays out of the initial bundle. */
export default function PaletteBody({ projects, notes, goSection, goPlace, goHref, close }: Props) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [reduced, setReduced] = useState(reducedMotion);
  const [palette, setPalette] = useState(live.palette);
  const [sound, setSound] = useState(soundEnabled);
  const debugAsked = /debug|shader/i.test(query);
  void SOUND_CHANGE;

  const copyEmail = async () => {
    if (!site.email) return;
    try { await navigator.clipboard.writeText(site.email); setStatus(`Copied ${site.email}`); }
    catch { setStatus(site.email); }
  };
  const downloadCv = () => {
    const a = Object.assign(document.createElement('a'), { href: site.cvPath, download: '' });
    document.body.append(a); a.click(); a.remove();
    close();
  };
  const motion = () => { const r = toggleReducedMotion(); setReduced(r); setStatus(r ? 'Reduced motion on for this session.' : 'Full motion on for this session.'); };
  const swap = () => { const next = palette === 'apex' ? 'ember' : 'apex'; setWorkPalette(next); setPalette(next); setStatus(`Work palette: ${next === 'apex' ? 'Apex' : 'Ember'}.`); };
  const snd = () => { const s = toggleSound(); setSound(s); setStatus(s ? 'Soundscape on for this session.' : 'Soundscape muted.'); };
  const stress = () => { close(); window.dispatchEvent(new Event('stage:stress')); };
  const receipts = () => { close(); window.dispatchEvent(new Event('stage:receipts')); };
  const trailer = () => { close(); window.dispatchEvent(new Event('stage:trailer')); };

  return (
    <Command label="Search" loop filter={match} shouldFilter={!debugAsked}>
      <Command.Input value={query} onValueChange={setQuery} placeholder="Search projects, places and posts" aria-label="Search" autoFocus />
      <Command.List>
        <Command.Empty className="mono">Nothing matches.</Command.Empty>
        {debugAsked ? (
          <Command.Group heading="Stage">
            <Command.Item value="toggle telemetry pill" onSelect={() => { toggleDebug(); close(); }}>
              <span>Toggle telemetry pill</span><span className="mono">fps · uP · focus · camera</span>
            </Command.Item>
          </Command.Group>
        ) : (
          <>
            <Command.Group heading="Sections">
              {SECTIONS.map((s) => (
                <Command.Item key={s.id} value={`${s.label} section ${'more' in s ? s.more : ''}`} onSelect={() => goSection(s.id)}>
                  <span>{s.label}</span><span className="mono">section</span>
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="Projects">
              {projects.map((p) => (
                <Command.Item key={p.slug} value={`${p.title} project work ${p.about}`} onSelect={() => goHref(`/work/${p.slug}`)}>
                  <span>{p.title}</span><span className="mono">project</span>
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="Places">
              {PLACES.map((p, i) => (
                <Command.Item key={p.id} value={`${p.name} ${p.country} ${p.tier === 'orbit' ? 'field' : 'city'} ${p.entries.map((e) => `${e.title} ${e.text}`).join(' ')}`} onSelect={() => goPlace(i)}>
                  <span>{p.name}</span><span className="mono">{p.tier === 'orbit' ? 'field' : 'city'} · {p.when}</span>
                </Command.Item>
              ))}
            </Command.Group>
            {notes.length > 0 && (
              <Command.Group heading="Blog">
                {notes.map((n) => (
                  <Command.Item key={n.url} value={`${n.title} note writing blog`} onSelect={() => window.location.assign(n.url)}>
                    <span>{n.title}</span><span className="mono">{n.date}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            <Command.Group heading="Side quests">
              {ROOMS.map((r) => (
                <Command.Item key={r.slug} value={`${r.title} ${r.kind} ${r.line} side quest room`} onSelect={() => goHref(`/side/${r.slug}`)}>
                  <span>{r.title}</span><span className="mono">{r.kind.toLowerCase()}</span>
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="Toys and pages">
              {SIDE_ROOMS.map((r) => (
                <Command.Item key={r.id} value={`${r.title} side room`} onSelect={() => goHref(`/side#${r.id}`)}>
                  <span>{r.title}</span><span className="mono">toy</span>
                </Command.Item>
              ))}
              <Command.Item value="cv resume curriculum vitae experience education" onSelect={() => goHref('/cv')}>
                <span>CV</span><span className="mono">page</span>
              </Command.Item>
              <Command.Item value="now lab notebook log dated versions" onSelect={() => goHref('/now')}>
                <span>Now, lab notebook</span><span className="mono">page</span>
              </Command.Item>
              <Command.Item value="colophon how this site is made" onSelect={() => goHref('/colophon')}>
                <span>How this site is made</span><span className="mono">page</span>
              </Command.Item>
            </Command.Group>
            <Command.Group heading="Actions">
              {site.email && (
                <Command.Item value="email copy address contact" onSelect={copyEmail}>
                  <span>Copy email</span><span className="mono">{site.email}</span>
                </Command.Item>
              )}
              {hasCv && (
                <Command.Item value="download cv resume pdf" onSelect={downloadCv}>
                  <span>Download CV</span><span className="mono">PDF</span>
                </Command.Item>
              )}
              <Command.Item value="toggle reduced motion animation" onSelect={motion}>
                <span>Toggle reduced motion</span><span className="mono">{reduced ? 'on' : 'off'}</span>
              </Command.Item>
              <Command.Item value="toggle sound effects audio" onSelect={snd}>
                <span>Toggle stage soundscape</span><span className="mono">{sound ? 'on' : 'off'}</span>
              </Command.Item>
              <Command.Item value="stress test this page melt recovery" onSelect={stress}>
                <span>Stress-test this page</span><span className="mono">Shift+S</span>
              </Command.Item>
              <Command.Item value="receipts layer provenance links" onSelect={receipts}>
                <span>Mark the sourced figures</span><span className="mono">Shift+R</span>
              </Command.Item>
              <Command.Item value="watch 30s site film trailer video" onSelect={trailer}>
                <span>Watch 30 s site film</span><span className="mono">video · 720p</span>
              </Command.Item>
              <Command.Item value="switch work palette apex ember colours" onSelect={swap}>
                <span>Switch work palette</span><span className="mono">{palette === 'apex' ? 'Apex → Ember' : 'Ember → Apex'}</span>
              </Command.Item>
            </Command.Group>
          </>
        )}
      </Command.List>
      <p className="pal-status mono" role="status" aria-live="polite">{status}</p>
    </Command>
  );
}
