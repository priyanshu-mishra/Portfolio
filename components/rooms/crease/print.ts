/** The crease pattern as a two-colour print: mountains solid cobalt, valleys dashed wine. */
import type { Model } from './pattern';

export const PAPER = '#FBF1EA', COBALT = '#1F3FC4', WINE = '#3A0F1E';
const S = 3000, M = 300;
const at = (v: number) => Math.round((S / 2 + v * (S / 2 - M)) * 10) / 10;

function lines(model: Model, wear?: ArrayLike<number>) {
  return model.edges.flatMap((e, i) => {
    if (e.kind === 'F') return [];
    const [a, b] = [model.nodes[e.a], model.nodes[e.b]];
    // creases that have been worked print heavier
    const width = e.kind === 'B' ? 4 : 8 + 10 * (wear?.[i] ?? 0);
    return [{ x1: at(a[0]), y1: at(-a[1]), x2: at(b[0]), y2: at(-b[1]), width, color: e.kind === 'M' ? COBALT : WINE, dash: e.kind === 'V' ? [34, 22] : [] }];
  });
}

export function toSvg(model: Model, title: string, wear?: ArrayLike<number>) {
  const l = lines(model, wear).map((s) => `<path d="M${s.x1} ${s.y1}L${s.x2} ${s.y2}" stroke="${s.color}" stroke-width="${s.width.toFixed(1)}"${s.dash.length ? ` stroke-dasharray="${s.dash.join(' ')}"` : ''}/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="${PAPER}"/><g stroke-linecap="round" fill="none">${l}</g>`
    + `<g font-family="serif" font-size="64" fill="${WINE}"><text x="${M}" y="${S - 110}">${title}</text><path d="M1800 ${S - 130}h170" stroke="${COBALT}" stroke-width="10"/><text x="2000" y="${S - 110}">Mountain</text><path d="M2350 ${S - 130}h170" stroke="${WINE}" stroke-width="10" stroke-dasharray="34 22"/><text x="2550" y="${S - 110}">Valley</text></g></svg>`;
}

function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const saveSvg = (model: Model, title: string, file: string, wear?: ArrayLike<number>) => save(new Blob([toSvg(model, title, wear)], { type: 'image/svg+xml' }), `${file}.svg`);

export function savePng(model: Model, title: string, file: string, wear?: ArrayLike<number>) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  x.fillStyle = PAPER; x.fillRect(0, 0, S, S);
  x.lineCap = 'round';
  const stroke = (color: string, width: number, dash: number[], x1: number, y1: number, x2: number, y2: number) => {
    x.strokeStyle = color; x.lineWidth = width; x.setLineDash(dash);
    x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
  };
  for (const s of lines(model, wear)) stroke(s.color, s.width, s.dash, s.x1, s.y1, s.x2, s.y2);
  x.fillStyle = WINE; x.font = '64px serif';
  x.fillText(title, M, S - 110);
  x.fillText('Mountain', 2000, S - 110);
  x.fillText('Valley', 2550, S - 110);
  stroke(COBALT, 10, [], 1800, S - 130, 1970, S - 130);
  stroke(WINE, 10, [34, 22], 2350, S - 130, 2520, S - 130);
  c.toBlob((b) => b && save(b, `${file}.png`), 'image/png');
}
