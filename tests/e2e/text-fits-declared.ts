// The cuts the walk of every screen (screens-text-fits.spec.ts) has already seen and that wait on their issue, in each
// language: still measured, and the walk fails as well when one no longer shows, so its line goes with its fix.
import type { DeclaredCut } from './declared-cuts';
import type { Language } from './text-fits-table';

export const DECLARED: Readonly<Record<Language, readonly DeclaredCut[]>> = {
  es: [],
  en: [],
};

/** The same for the screens of text-fits-records.ts, walked in Spanish. */
export const DECLARED_SHEETS: readonly DeclaredCut[] = [];
