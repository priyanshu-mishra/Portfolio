/** The sensitometry: one set of numbers, used by the CPU check and pasted into the shaders. */
export const DMIN = 0.05, DMAX = 2.12;            // paper white and the deepest black
export const SLOPE = [2.6, 3.4, 4.4, 5.6, 7.2, 9]; // contrast grades 0 to 5
export const D_MID = 0.74;                         // 18 % grey on paper: what log E = 0 prints as
export const STD_DEV = 30;                         // seconds in the developer at rest
export const STD_PRINT = 8;                        // seconds under the lamp for a well exposed negative
export const FILM = { gamma: 0.62, toe: 2.4, max: 2.3, mid: 0.08 };
export const APERTURES = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];
export const SHUTTERS = [1 / 30, 1 / 15, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4];

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const P_MID = (D_MID - DMIN) / (DMAX - DMIN);

/** Final density for a log10 exposure (relative to the mid tone) at a grade. */
export function density(logE: number, grade: number): number {
  const k = SLOPE[grade], c = Math.log(1 / P_MID - 1) / k;
  return DMIN + (DMAX - DMIN) / (1 + Math.exp(-k * (logE - c)));
}

/** Density after `tau` seconds of development. Dark tones come up first; long baths darken and fog. */
export function developed(logE: number, grade: number, tau: number): number {
  const d = density(logE + 0.3 * Math.log10(Math.max(tau, STD_DEV) / STD_DEV), grade);
  const s = (d - DMIN) / (DMAX - DMIN);
  const gain = 1 - Math.exp(-Math.max(0, tau - (12 - 9 * s)) / 6.5);
  const fog = 0.32 * clamp((tau - 60) / 150, 0, 1);
  return Math.min(DMAX, DMIN + (d - DMIN) * gain + fog);
}

/** Stops above (+) or below (-) the meter's reading for a camera setting. */
export const stops = (aperture: number, shutter: number) => Math.log2(shutter / 0.25) + 2 * Math.log2(5.6 / aperture);

/** Density of the developed film for a scene luminance. */
export function filmDensity(h: number): number {
  const x = Math.log10(Math.max(h, 1e-6)) + FILM.toe;
  return Math.min(FILM.max, FILM.gamma * Math.log10(1 + 10 ** (3 * x)) / 3);
}

const f = (n: number) => n.toFixed(5);
export const CURVE_GLSL = `
const float SLOPE[6]=float[6](${SLOPE.map(f).join(',')});
float density(float logE,int g){float k=SLOPE[g];float c=${f(Math.log(1 / P_MID - 1))}/k;return ${f(DMIN)}+${f(DMAX - DMIN)}/(1.+exp(-k*(logE-c)));}
float developed(float logE,int g,float tau){
  float d=density(logE+0.3*log(max(tau,${f(STD_DEV)})/${f(STD_DEV)})/log(10.),g);
  float s=(d-${f(DMIN)})/${f(DMAX - DMIN)};
  float gain=1.-exp(-max(0.,tau-(12.-9.*s))/6.5);
  float fog=0.32*clamp((tau-60.)/150.,0.,1.);
  return min(${f(DMAX)},${f(DMIN)}+(d-${f(DMIN)})*gain+fog);}
float filmD(float h){float x=log(max(h,1e-6))/log(10.)+${f(FILM.toe)};return min(${f(FILM.max)},${f(FILM.gamma)}*log(1.+pow(10.,3.*x))/log(10.)/3.);}
const float DREF=${f(filmDensity(FILM.mid))};
`;
