// The cuts the walks of the texts (screens-text-fits.spec.ts, windows-text-fits.spec.ts) have already seen and that wait
// on their issue, in each language: still measured, and the walk fails as well when one no longer shows, so its line goes
// with its fix.
import type { DeclaredCut, DeclaredWindow } from './declared-cuts';
import type { Language } from './text-fits-table';

const ISSUE = 'hub#5662';

export const DECLARED: Readonly<Record<Language, readonly DeclaredCut[]>> = {
  es: [],
  en: [],
};

/** The same for the screens of text-fits-records.ts, walked in Spanish. */
export const DECLARED_SHEETS: readonly DeclaredCut[] = [];

/** The same for the windows of the lists: the sample row of «Columns». A long value of these lists ends in «…», and on a
 *  phone a name of one long word breaks inside beside the other columns. */
const ofPreview = (list: string, kind: string, box: string): DeclaredWindow => ({ window: `«Columns», ${list}`, kind, box, issue: ISSUE });
export const DECLARED_WINDOWS: readonly DeclaredWindow[] = [
  ...['quote-list', 'verifactu-queue', 'verifactu-events'].map((list) => ofPreview(`${list}-columns`, 'ellipsis', 'span.data-table__text')),
  ofPreview('', 'split-word', 'span.data-table__identity-title'),
];
