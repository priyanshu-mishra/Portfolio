'use client';

import { openPalette } from './palette-events';

export function SearchButton() {
  return (
    <button type="button" className="kbd" aria-label="Search ⌘K" aria-haspopup="dialog" onClick={openPalette}>
      Search <kbd>⌘K</kbd>
    </button>
  );
}
