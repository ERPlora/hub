// The cuts the walks of the texts (screens-text-fits.spec.ts, windows-text-fits.spec.ts) have already seen and that wait
// on their issue, in each language: still measured, and the walk fails as well when one no longer shows, so its line goes
// with its fix.
import type { DeclaredCut, DeclaredWindow } from './declared-cuts';
import type { Language } from './text-fits-table';

export const DECLARED: Readonly<Record<Language, readonly DeclaredCut[]>> = {
  es: [],
  en: [],
};

/** The same for the screens of text-fits-records.ts, walked in Spanish. */
export const DECLARED_SHEETS: readonly DeclaredCut[] = [];

/** The same for the windows a press opens on the screens. */
export const DECLARED_WINDOWS: readonly DeclaredWindow[] = [];
