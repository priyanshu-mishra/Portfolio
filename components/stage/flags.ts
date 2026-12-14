/**
 * Minimal 16x11 inline SVG flags for the 9 countries on the globe route.
 * Shown softly beside the active city pin so stops read crisply without heavy rings.
 */
const SVG_START = '<svg viewBox="0 0 16 11" width="16" height="11" aria-hidden="true">';
const SVG_END = '</svg>';

const FLAGS: Record<string, string> = {
  India:
    '<rect width="16" height="3.7" fill="#FF9933"/>' +
    '<rect y="3.7" width="16" height="3.6" fill="#FFFFFF"/>' +
    '<rect y="7.3" width="16" height="3.7" fill="#138808"/>' +
    '<circle cx="8" cy="5.5" r="1.15" fill="none" stroke="#1D3A8A" stroke-width="0.7"/>',
  UAE:
    '<rect width="16" height="3.7" fill="#009E49"/>' +
    '<rect y="3.7" width="16" height="3.6" fill="#FFFFFF"/>' +
    '<rect y="7.3" width="16" height="3.7" fill="#111111"/>' +
    '<rect width="4.2" height="11" fill="#EF3340"/>',
  USA:
    '<rect width="16" height="11" fill="#FFFFFF"/>' +
    '<rect width="16" height="1.6" fill="#C93338"/>' +
    '<rect y="3.1" width="16" height="1.6" fill="#C93338"/>' +
    '<rect y="6.2" width="16" height="1.6" fill="#C93338"/>' +
    '<rect y="9.4" width="16" height="1.6" fill="#C93338"/>' +
    '<rect width="7.2" height="6.2" fill="#2A4C8C"/>' +
    '<circle cx="2.3" cy="2.1" r="0.55" fill="#FFFFFF"/>' +
    '<circle cx="4.9" cy="2.1" r="0.55" fill="#FFFFFF"/>' +
    '<circle cx="3.6" cy="4.2" r="0.55" fill="#FFFFFF"/>',
  Germany:
    '<rect width="16" height="3.7" fill="#141414"/>' +
    '<rect y="3.7" width="16" height="3.6" fill="#DD2E34"/>' +
    '<rect y="7.3" width="16" height="3.7" fill="#F2C229"/>',
  UK:
    '<rect width="16" height="11" fill="#1E3F8B"/>' +
    '<path d="M0 0L16 11M16 0L0 11" stroke="#FFFFFF" stroke-width="2.1"/>' +
    '<path d="M0 0L16 11M16 0L0 11" stroke="#C82834" stroke-width="0.9"/>' +
    '<path d="M8 0V11M0 5.5H16" stroke="#FFFFFF" stroke-width="3.2"/>' +
    '<path d="M8 0V11M0 5.5H16" stroke="#C82834" stroke-width="1.6"/>',
  Greece:
    '<rect width="16" height="11" fill="#1F75C8"/>' +
    '<rect y="1.6" width="16" height="1.4" fill="#FFFFFF"/>' +
    '<rect y="4.5" width="16" height="1.4" fill="#FFFFFF"/>' +
    '<rect y="7.4" width="16" height="1.4" fill="#FFFFFF"/>' +
    '<rect width="6.2" height="6" fill="#1F75C8"/>' +
    '<path d="M3.1 0V6M0 3H6.2" stroke="#FFFFFF" stroke-width="1.4"/>',
  Georgia:
    '<rect width="16" height="11" fill="#FFFFFF"/>' +
    '<path d="M8 0V11M0 5.5H16" stroke="#D9252E" stroke-width="2.2"/>' +
    '<rect x="2.6" y="1.6" width="1.6" height="1.6" fill="#D9252E"/>' +
    '<rect x="11.8" y="1.6" width="1.6" height="1.6" fill="#D9252E"/>' +
    '<rect x="2.6" y="7.8" width="1.6" height="1.6" fill="#D9252E"/>' +
    '<rect x="11.8" y="7.8" width="1.6" height="1.6" fill="#D9252E"/>',
  Singapore:
    '<rect width="16" height="5.5" fill="#DF2B36"/>' +
    '<rect y="5.5" width="16" height="5.5" fill="#FFFFFF"/>' +
    '<circle cx="4" cy="2.75" r="1.45" fill="#FFFFFF"/>' +
    '<circle cx="4.7" cy="2.75" r="1.25" fill="#DF2B36"/>',
  'Türkiye':
    '<rect width="16" height="11" fill="#D81924"/>' +
    '<circle cx="6.2" cy="5.5" r="2.2" fill="#FFFFFF"/>' +
    '<circle cx="6.9" cy="5.5" r="1.75" fill="#D81924"/>' +
    '<circle cx="9.6" cy="5.5" r="0.7" fill="#FFFFFF"/>',
};

const FALLBACK =
  '<rect width="16" height="3.7" fill="#888888"/>' +
  '<rect y="3.7" width="16" height="3.6" fill="#DDDDDD"/>' +
  '<rect y="7.3" width="16" height="3.7" fill="#888888"/>';

export function flagSvg(country: string): string {
  return `${SVG_START}${FLAGS[country] ?? FALLBACK}${SVG_END}`;
}
