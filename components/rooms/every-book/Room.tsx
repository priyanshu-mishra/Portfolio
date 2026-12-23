'use client';

import { IM_Fell_English } from 'next/font/google';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { addressOf, compose, lines, mod, normalise, pageAt, place, randomAddress, COLS, LINES, MAX_INPUT } from './library';
import { createScene, type Scene } from './scene';
import './library.css';

const face = IM_Fell_English({ weight: '400', style: ['normal', 'italic'], subsets: ['latin'], display: 'swap', preload: false });

/** A short seed ('t' typed words, 'r' a random book) plus how many pages have been turned from it. */
interface Open { kind: 't' | 'r'; seed: string; turn: number }
interface Reading extends Open { text: string[]; mark: [number, number] | null; gallery: string; wall: number; shelf: number; volume: number; page: number }

function read(o: Open): Reading {
  const made = o.kind === 't' ? compose(o.seed) : null;
  const address = mod((made ? addressOf(made.page) : randomAddress(o.seed)) + BigInt(o.turn));
  const p = place(address);
  // The page is read back out of its address, not remembered.
  return { ...o, ...p, gallery: p.gallery.toString(), text: lines(pageAt(address)), mark: made && !o.turn ? [made.start, o.seed.length] : null };
}

function marked(line: string, i: number, mark: Reading['mark']): ReactNode {
  if (!mark) return line;
  const a = Math.max(0, mark[0] - i * COLS), b = Math.min(COLS, mark[0] + mark[1] - i * COLS);
  return a < b ? <>{line.slice(0, a)}<mark>{line.slice(a, b)}</mark>{line.slice(b)}</> : line;
}

const short = (g: string) => (g.length > 24 ? `${g.slice(0, 9)}…${g.slice(-9)}` : g);

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null), sheet = useRef<HTMLDivElement>(null), pageEl = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState('');
  const [book, setBook] = useState<Reading | null>(null);
  const [phase, setPhase] = useState<'idle' | 'flying' | 'reading'>('idle');
  const [says, setSays] = useState('');
  const [copied, setCopied] = useState('');

  function go(o: Open) {
    const r = read(o);
    setBook(r); setCopied(''); setPhase('flying');
    const arrive = () => setPhase('reading');
    if (scene.current) scene.current.fly(r, arrive); else arrive();
  }

  useEffect(() => {
    scene.current = createScene(canvas.current!);
    const fromHash = () => {
      const q = new URLSearchParams(location.hash.slice(1)), t = normalise(q.get('t') ?? '').text, r = (q.get('r') ?? '').slice(0, 24);
      if (!t && !r) return;
      const turn = Math.trunc(Number(q.get('n') ?? 0));
      go({ kind: t ? 't' : 'r', seed: t || r, turn: Math.abs(turn) <= 1e6 ? turn : 0 });
    };
    // A frame later, so the fonts and first view are up before a shared link flies off.
    const timer = setTimeout(fromHash, 60);
    window.addEventListener('hashchange', fromHash);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') scene.current?.skip(); };
    window.addEventListener('keydown', key);
    return () => { clearTimeout(timer); window.removeEventListener('hashchange', fromHash); window.removeEventListener('keydown', key); scene.current?.dispose(); scene.current = null; };
  }, []);

  // Fit forty lines of print to the sheet, whatever the longest line comes to.
  useEffect(() => {
    const box = sheet.current, el = pageEl.current;
    if (phase !== 'reading' || !box || !el || !book) return;
    const fit = () => {
      el.style.fontSize = '100px';
      const widest = Math.max(...Array.from(el.querySelectorAll('span'), (s) => s.offsetWidth));
      const size = Math.min((100 * el.clientWidth) / widest, el.clientHeight / (LINES * 1.24));
      el.style.fontSize = `${Math.floor(size * 10) / 10}px`;
    };
    fit();
    void document.fonts.ready.then(fit);
    const ro = new ResizeObserver(fit); ro.observe(box);
    return () => ro.disconnect();
  }, [phase, book]);

  useEffect(() => { if (phase === 'reading') sheet.current?.focus({ preventScroll: true }); }, [phase]);

  const typed = normalise(input);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!typed.text) { setSays('Type a few letters first. The shelves hold a to z, spaces, commas and full stops.'); return; }
    setSays('');
    go({ kind: 't', seed: typed.text, turn: 0 });
  };
  const random = () => { setSays(''); go({ kind: 'r', seed: crypto.getRandomValues(new Uint32Array(1))[0].toString(36), turn: 0 }); };
  const close = () => { setPhase('idle'); setBook(null); scene.current?.idle(); history.replaceState(null, '', location.pathname); };
  const turn = (by: number) => { if (book) { setCopied(''); setBook(read({ kind: book.kind, seed: book.seed, turn: book.turn + by })); } };
  const copy = (what: 'link' | 'gallery') => {
    if (!book) return;
    let value = book.gallery;
    if (what === 'link') {
      const q = new URLSearchParams({ [book.kind]: book.seed, ...(book.turn ? { n: String(book.turn) } : {}) });
      history.replaceState(null, '', `#${q}`);
      value = location.href;
    }
    navigator.clipboard?.writeText(value).then(() => setCopied(what), () => setCopied('failed'));
  };

  const notes = [
    typed.dropped.length ? `Left out: ${typed.dropped.slice(0, 12).join(' ')}` : '',
    typed.lowered ? 'capitals made small' : '',
    typed.accents ? 'accents removed' : '',
  ].filter(Boolean).join('; ');

  return (
    <div className={`lib ${face.className}`} style={{ '--room-font': face.style.fontFamily } as CSSProperties} data-phase={phase}>
      <canvas ref={canvas} role="img" aria-label="Hexagonal galleries lined with bookshelves, stacked round an air shaft that falls out of sight." />

      {phase === 'idle' && (
        <div className="lib-desk">
          <p className="lib-title" aria-hidden="true">Every book</p>
          <p className="lib-say">Type a sentence. It is already on a shelf here.</p>
          <form onSubmit={submit}>
            <label htmlFor="lib-words" className="sr-only">Your sentence</label>
            <input id="lib-words" value={input} onChange={(e) => setInput(e.target.value)} maxLength={MAX_INPUT} placeholder="write something of your own" autoComplete="off" spellCheck={false} />
            <button type="submit" className="lib-find">Find it</button>
          </form>
          <p className="lib-norm" aria-live="polite">
            {says || (input && (notes || typed.lowered) ? <>The shelf will read <q>{typed.text || '…'}</q>. {notes && `${notes[0].toUpperCase()}${notes.slice(1)}.`}</> : '')}
          </p>
          <button type="button" className="lib-link" onClick={random}>Open any book</button>
        </div>
      )}

      {phase === 'flying' && <button type="button" className="lib-skip lib-link" onClick={() => scene.current?.skip()}>Skip to the page</button>}

      <p className="sr-only" aria-live="polite">
        {phase === 'reading' && book ? `${book.mark ? 'Found it. ' : ''}Wall ${book.wall}, shelf ${book.shelf}, volume ${book.volume}, page ${book.page}.` : ''}
      </p>

      {phase === 'reading' && book && (
        <div className="lib-reading">
          <div className="lib-sheet" ref={sheet} tabIndex={-1} aria-label={`Page ${book.page}`} role="region">
            <div className="lib-page" ref={pageEl}>
              {book.text.map((l, i) => <p key={i}><span>{marked(l, i, book.mark)}</span></p>)}
            </div>
            <p className="lib-folio">{book.page}</p>
          </div>
          <div className="lib-card">
            <p className="lib-where">Wall {book.wall}, shelf {book.shelf}, volume {book.volume}, page {book.page} of 410.</p>
            {book.mark && <p>Your words begin on line {Math.floor(book.mark[0] / COLS) + 1}, at letter {(book.mark[0] % COLS) + 1}.</p>}
            <div className="lib-gallery">
              <p>In gallery <span className="lib-num">{short(book.gallery)}</span></p>
              <details key={book.gallery}>
                <summary>Show all {book.gallery.length.toLocaleString('en-GB')} digits</summary>
                <p className="lib-digits" tabIndex={0} role="region" aria-label="Gallery number">{book.gallery}</p>
              </details>
              <button type="button" className="lib-link" onClick={() => copy('gallery')}>{copied === 'gallery' ? 'Number copied' : 'Copy the number'}</button>
            </div>
            <div className="lib-turn">
              <button type="button" onClick={() => turn(-1)}>Previous page</button>
              <button type="button" onClick={() => turn(1)}>Next page</button>
            </div>
            <button type="button" className="lib-link" onClick={() => copy('link')}>{copied === 'link' ? 'Link copied' : 'Copy a link to this page'}</button>
            <button type="button" className="lib-link" onClick={close}>Put the book back</button>
            {copied === 'failed' && <p role="alert">The browser would not copy. The address bar has the link.</p>}
          </div>
        </div>
      )}

      {phase !== 'flying' && (
        <details className="lib-note">
          <summary>How it works</summary>
          <div>
            <p>Each page is 40 lines of 80 symbols: a to z, space, comma and full stop. A reversible sum turns a page into its address and an address back into its page, so nothing is stored. There are 29<sup>3200</sup> pages, about 10<sup>4680</sup>. Nothing here was written by anyone. Your words are placed among noise, and that page’s address is worked out in your browser.</p>
            <p>The idea is Jorge Luis Borges’s, in <cite>The Library of Babel</cite> (1941). Jonathan Basile built an earlier online version at <a href="https://libraryofbabel.info">libraryofbabel.info</a>.</p>
          </div>
        </details>
      )}
    </div>
  );
}
