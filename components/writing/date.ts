const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** "2026-12-14" as "14 December 2026". */
export const longDate = (iso: string) => fmt.format(new Date(iso));
