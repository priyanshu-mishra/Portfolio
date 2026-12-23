/** The whole piece on one sheet: the line as it was drawn, then every section with its chords, bass, melodies and marks. */
import type { Band } from './bands';
import type { Role, Section } from './compose';
import { at, type Line } from './gesture';
import { MODE_NAME, pcName } from './theory';

const NAMES = { intro: 'Your line, alone', theme: 'With company', development: 'Taken apart', lift: 'Winding up', climax: 'Everyone', outro: 'Letting go' } as const;
export async function poster(line: Line, parts: Section[], band: Band, bpm: number, font: string, mono: string): Promise<Blob | null> {
  const W = 2400, H = 3200, M = 150, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, L = band.look, k = W - 2 * M; g.lineJoin = g.lineCap = 'round';
  g.fillStyle = L.sky; g.fillRect(0, 0, W, H);
  g.strokeStyle = L.ribbon; for (let i = 1; i <= 400; i++) { const a = (i - 1) / 400, b = i / 400, y = (u: number) => 860 - ((at(line.y, u - 0.014) + 2 * at(line.y, u) + at(line.y, u + 0.014)) / 4) * 600; g.lineWidth = 34 - 22 * at(line.s, b); g.beginPath(); g.moveTo(M + a * k, y(a)); g.lineTo(M + b * k, y(b)); g.stroke(); }
  // Rows of eight bars; the short sections share a row.
  const rows: Section[][] = []; for (const s of parts) { const r = rows.at(-1); if (s.bars === 4 && r?.length === 1 && r[0].bars === 4) r.push(s); else rows.push([s]); }
  const top = 1090, each = (H - top - 330) / rows.length, bh = each * 0.62;
  rows.forEach((row, j) => row.forEach((s, q) => {
    const x0 = M + (row.length > 1 || s.bars === 4 ? q * k * 0.5 : 0), per = k / 32, y0 = top + j * each, X = (t: number) => x0 + (t - s.t0) * per, pick = (p: Role) => s.notes.filter((n) => n.p === p && (!n.voice || n.voice === 'lowstrings')), mid = band.range.lead, Y = (m: number) => y0 + bh * 0.4 - 0.34 * bh * Math.tanh((m - mid) / 11);
    g.fillStyle = L.ribbon; g.font = `600 34px ${font}`; g.fillText(NAMES[s.kind], x0, y0 - 34);
    for (const c2 of s.slots) { g.fillStyle = c2.c.why === 'borrowed' ? L.lent : c2.c.fn === 'T' ? L.home : c2.c.fn === 'S' ? L.away : L.pull; g.fillRect(X(c2.t) + 3, y0 + bh - 62, c2.d * per - 6, 62); g.fillStyle = L.sky; g.font = `700 40px ${font}`; g.fillText(c2.c.name, X(c2.t) + 16, y0 + bh - 18, c2.d * per - 26); }
    g.fillStyle = L.hill; g.beginPath(); g.moveTo(X(pick('bass')[0]?.t ?? s.t0), y0 + bh - 66); for (const n of pick('bass')) { const y = y0 + bh - 66 - 24 - ((n.m - band.range.bass[0]) / 24) * bh * 0.3; g.lineTo(X(n.t), y); g.lineTo(X(n.t + n.d), y); } g.lineTo(X(s.t0 + s.bars * 4), y0 + bh - 66); g.fill();
    g.fillStyle = L.mark; for (const n of s.notes) if (n.p === 'pulse') { g.globalAlpha = 0.25 + n.v * 0.5; g.fillRect(X(n.t), y0 + bh + 10 + (['hat', 'shaker', 'brush', 'te', 'rim'].includes(n.voice ?? '') ? 26 : 0), 4, 10 + n.v * 14); } g.globalAlpha = 1;
    for (const [p, col, w] of [['counter', L.second, 7], ['answer', L.second, 7], ['lead', L.ribbon, 14]] as const) { g.strokeStyle = col; g.lineWidth = w; const ns = pick(p); g.beginPath(); ns.forEach((n, i) => { const y = Y(n.m), b = ns[i - 1]; if (!b || n.t - b.t - b.d > 0.6) g.moveTo(X(n.t), y); else g.bezierCurveTo(X(n.t) - per * 0.12, Y(b.m), X(n.t) - per * 0.25, y, X(n.t), y); g.lineTo(X(n.t + n.d * 0.85), y); }); g.stroke(); }
  }));
  const s = parts[0]; g.fillStyle = L.ribbon; g.font = `800 150px ${font}`; g.fillText('One line', M - 6, H - 130);
  g.font = `400 32px ${mono}`; g.textAlign = 'right'; g.fillText(`${band.name}, ${pcName(s.tonic, s.tonic, s.mode)} ${MODE_NAME[s.mode]}, ${Math.round(bpm)} beats a minute`, W - M, H - 176); g.fillText('Written by code, from one drawn line', W - M, H - 130);
  return new Promise((done) => c.toBlob(done, 'image/png'));
}
