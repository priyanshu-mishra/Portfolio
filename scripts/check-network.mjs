// The hero graph repeats each project's title and threads (client code must not import lib/content): fail if they drift.
import fs from 'node:fs';
const src = fs.readFileSync('content/network.ts', 'utf8'), dir = 'content/projects/', bad = [];
const front = (f) => fs.readFileSync(dir + f, 'utf8').split('---')[1];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.mdx'))) {
  const slug = f.replace(/\.mdx$/, ''), y = front(f), threads = [...(y.match(/^threads:\s*\[(.*?)\]/m)?.[1] ?? '').matchAll(/[\w-]+/g)].map((m) => m[0]).sort().join();
  const row = src.split('\n').find((l) => l.includes(`'${slug}'`) && l.includes('threads'));
  if (!row) { bad.push(`${slug}: missing from NET_PROJECTS`); continue; }
  const mine = [...(row.match(/threads:\s*\[(.*?)\]/)?.[1] ?? '').matchAll(/[\w-]+/g)].map((m) => m[0]).sort().join();
  if (mine !== threads) bad.push(`${slug}: threads ${mine} here, ${threads} in the project`);
}
if (bad.length) { console.error('check-network:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('check-network: graph matches content/projects');
