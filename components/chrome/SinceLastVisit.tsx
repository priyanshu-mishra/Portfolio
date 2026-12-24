'use client';

import Link from 'next/link';
import { Fragment, useSyncExternalStore } from 'react';
import './since.css';

export type SinceChange = { kind: 'log' | 'note' | 'project'; added: string; title: string; href: string };

const PREV = 'pm:prevVisit';
const LAST = 'pm:lastVisit';
const DISMISSED = 'pm:sinceDismissed';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Local-only dismissal notifier: sessionStorage does not fire events in the same tab. */
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};

/**
 * One stable string per session: the previous visit's ISO timestamp, 'none' on a first visit, or 'dismissed'.
 * Reading it also records this session's start (once), so a second page in the same session sees the same value.
 */
function snapshot(): string {
  try {
    if (sessionStorage.getItem(DISMISSED)) return 'dismissed';
  } catch {
    /* storage unavailable */
  }
  let prev: string | null = null;
  try {
    prev = sessionStorage.getItem(PREV);
  } catch {
    return 'none';
  }
  if (prev === null) {
    let last: string | null = null;
    try {
      last = localStorage.getItem(LAST);
    } catch {
      /* ignore */
    }
    prev = last ?? 'none';
    try {
      sessionStorage.setItem(PREV, prev);
      localStorage.setItem(LAST, new Date().toISOString());
    } catch {
      /* ignore */
    }
  }
  return prev;
}

const dismiss = () => {
  try {
    sessionStorage.setItem(DISMISSED, '1');
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const dayLabel = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

export function SinceLastVisit({ changes, commitDays }: { changes: SinceChange[]; commitDays: [string, number][] }) {
  const prev = useSyncExternalStore(subscribe, snapshot, () => null);
  if (prev === null || prev === 'none' || prev === 'dismissed') return null;
  const prevDay = prev.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(prevDay)) return null;

  const fresh = changes.filter((c) => c.added > prevDay);
  const logs = fresh.filter((c) => c.kind === 'log');
  const notes = fresh.filter((c) => c.kind === 'note');
  const projects = fresh.filter((c) => c.kind === 'project');
  const commits = commitDays.reduce((n, [day, c]) => (day > prevDay ? n + c : n), 0);

  const parts: { key: string; href: string; text: string }[] = [];
  if (logs.length) parts.push({ key: 'log', href: '/now', text: plural(logs.length, 'log entry', 'log entries') });
  if (notes.length) parts.push({ key: 'note', href: notes.length === 1 ? notes[0].href : '/writing', text: plural(notes.length, 'blog post', 'blog posts') });
  if (projects.length) parts.push({ key: 'project', href: projects.length === 1 ? projects[0].href : '/#work', text: plural(projects.length, 'project', 'projects') });
  if (commits) parts.push({ key: 'commits', href: '/now', text: plural(commits, 'public commit', 'public commits') });
  if (!parts.length) return null;

  return (
    <p className="since" role="status">
      <span>
        Since you were last here ({dayLabel(prevDay)}):{' '}
        {parts.map((p, i) => (
          <Fragment key={p.key}>
            {i > 0 && ', '}
            <Link href={p.href}>{p.text}</Link>
          </Fragment>
        ))}
        . <Link href="/now">See the log.</Link>
      </span>
      <button type="button" className="since-x" aria-label="Dismiss: since your last visit" onClick={dismiss}>
        ×
      </button>
    </p>
  );
}
