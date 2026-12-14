#!/usr/bin/env node
/**
 * Snapshot of public commit activity for the seismograph on /now.
 *
 * Writes content/data/activity.json: per-day commit counts only (author date, UTC, default branch,
 * bots excluded). No messages, no SHAs, no emails. Run by hand (`npm run snapshot:activity`);
 * the build never touches the network.
 *
 * Fetch order per repo: `gh api --paginate`, then plain fetch (User-Agent "portfolio-snapshot",
 * optional GITHUB_TOKEN). A repo that fails keeps its previous object, marked "stale". The script
 * always exits 0.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OWNER = 'priyanshu-mishra';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'data', 'activity.json');
const SOURCE = 'GitHub REST API, default-branch commits, author date (UTC), bots excluded';

const REPOS = [
  { id: 'aegis', name: 'Aegis: risk', href: '/work/aegis' },
  { id: 'Apex-Arena', name: 'Apex Arena', href: '/work/apex-arena' },
  { id: 'Kodu', name: 'Kodu', href: '/work/kodu' },
  { id: 'agentic-credit-platform', name: 'Aegis: credit', href: '/work/aegis-credit' },
  { id: 'Portfolio', name: 'This site', href: '/colophon' },
];

/** Only the two fields we need survive past this point. */
const slim = (c) => ({ date: c?.commit?.author?.date ?? null, bot: c?.author?.type === 'Bot' });

function viaGh(repo) {
  const raw = execFileSync(
    'gh',
    ['api', `repos/${OWNER}/${repo}/commits?per_page=100`, '--paginate', '--jq', '.[] | {d: .commit.author.date, t: (.author.type // "")}'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000, maxBuffer: 32 * 1024 * 1024 },
  );
  return raw.split('\n').filter(Boolean).map((l) => {
    const o = JSON.parse(l);
    return { date: o.d ?? null, bot: o.t === 'Bot' };
  });
}

async function viaFetch(repo) {
  const headers = { 'User-Agent': 'portfolio-snapshot', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const out = [];
  for (let page = 1; page < 100; page++) {
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/commits?per_page=100&page=${page}`, {
      headers, signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const batch = await res.json();
    if (!Array.isArray(batch)) throw new Error('unexpected response');
    out.push(...batch.map(slim));
    if (batch.length < 100) break;
  }
  return out;
}

function bucket(commits) {
  const days = new Map();
  for (const c of commits) {
    if (c.bot || typeof c.date !== 'string') continue;
    const d = c.date.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    days.set(d, (days.get(d) ?? 0) + 1);
  }
  return [...days.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

function readPrevious() {
  try {
    const prev = JSON.parse(readFileSync(OUT, 'utf8'));
    return new Map((prev.repos ?? []).map((r) => [r.id, r]));
  } catch {
    return new Map();
  }
}

async function main() {
  const prev = readPrevious();
  const repos = [];
  const rows = [];
  for (const r of REPOS) {
    let commits = null;
    let how = '';
    try {
      commits = viaGh(r.id);
      how = 'gh';
    } catch {
      try {
        commits = await viaFetch(r.id);
        how = 'fetch';
      } catch (e) {
        console.warn(`warn: ${r.id}: ${e instanceof Error ? e.message : e}`);
      }
    }
    const days = commits ? bucket(commits) : null;
    if (days && days.length) {
      const total = days.reduce((s, [, c]) => s + c, 0);
      repos.push({
        id: r.id, name: r.name, url: `https://github.com/${OWNER}/${r.id}`, href: r.href,
        total, first: days[0][0], last: days[days.length - 1][0], days,
      });
      rows.push([r.id, how, total, days[0][0], days[days.length - 1][0]]);
    } else if (prev.has(r.id)) {
      const old = prev.get(r.id);
      repos.push({ ...old, stale: true });
      rows.push([r.id, 'stale', old.total, old.first, old.last]);
    } else {
      rows.push([r.id, 'omitted', '-', '-', '-']);
    }
  }

  const snapshot = new Date().toISOString().slice(0, 10);
  if (!repos.some((r) => !r.stale) && prev.size) {
    console.warn('warn: no repo could be fetched; keeping the existing file unchanged.');
  } else {
    const doc = { source: SOURCE, snapshot, repos };
    // One day per line keeps diffs readable without bloating the file.
    const json = JSON.stringify(doc, null, 2).replace(
      /\[\n\s+"(\d{4}-\d{2}-\d{2})",\n\s+(\d+)\n\s+\]/g,
      '["$1", $2]',
    );
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, json + '\n');
  }

  console.log(`activity snapshot ${snapshot}`);
  console.table(rows.map(([repo, via, total, first, last]) => ({ repo, via, total, first, last })));
}

main().catch((e) => {
  console.warn(`warn: snapshot failed: ${e instanceof Error ? e.message : e}`);
}).finally(() => process.exit(0));
