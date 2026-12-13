export const PALETTE_OPEN = 'palette:open';
export const openPalette = () => window.dispatchEvent(new Event(PALETTE_OPEN));
