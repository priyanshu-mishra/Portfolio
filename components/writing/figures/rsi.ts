/** Arithmetic of the internal and public gap. Progress is in months of work at today’s pace; the pace multiplies by g each year. */
export const SPAN = 24;
export const progress = (month: number, g: number) => (g === 1 ? month : (12 * (g ** (month / 12) - 1)) / Math.log(g));
/** What the newest model has that the public one, `delay` months older, does not. */
export const gap = (delay: number, g: number, month = SPAN) => progress(month, g) - progress(month - delay, g);
