// The cuts the walk of every screen (screens-text-fits.spec.ts) has already seen and that wait on their issue, in each
// language: still measured, and the walk fails as well when one no longer shows, so its line goes with its fix.
import type { DeclaredCut } from './declared-cuts';
import type { Language } from './text-fits-table';

const FISCAL = 'hub#4732';
const largest = (screen: string, kind: string, text: string): DeclaredCut => ({ screen, size: '360-120', kind, text, issue: FISCAL });

export const DECLARED: Readonly<Record<Language, readonly DeclaredCut[]>> = {
  es: [
    largest('/verifactu/config', 'ellipsis', 'Nombre y apellidos de quien firma'),
  ],
  en: [],
};

/** The same for the screens of text-fits-records.ts, walked in Spanish. */
export const DECLARED_SHEETS: readonly DeclaredCut[] = [
  { screen: 'email inbox · a scheduled answer in its thread', size: '320', kind: 'overflow', text: '46 px past the right edge', issue: 'ui#568' },
];
