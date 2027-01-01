// The cuts the walks of the texts (screens-text-fits.spec.ts, windows-text-fits.spec.ts) have already seen and that wait
// on their issue, in each language: still measured, and the walk fails as well when one no longer shows, so its line goes
// with its fix.
import type { DeclaredCut, DeclaredWindow } from './declared-cuts';
import type { Language } from './text-fits-table';

const FISCAL = 'hub#4732';
const PREVIEW = 'hub#5419';

export const DECLARED: Readonly<Record<Language, readonly DeclaredCut[]>> = {
  es: [],
  en: [{ screen: '/verifactu/config', size: '375', kind: 'split-word', text: '24-72', issue: FISCAL }],
};

/** The same for the screens of text-fits-records.ts, walked in Spanish. */
export const DECLARED_SHEETS: readonly DeclaredCut[] = [];

/** The same for the screen of one record: the number in the events of a VeriFactu record. Whether it breaks depends on the
 *  time written before it, so at no size nor language is it sure to show. */
export const DECLARED_RECORDS: readonly DeclaredWindow[] = [{ window: 'a record of VeriFactu', kind: 'split-word', box: 'li', issue: FISCAL }];

/** The same for the windows of the lists: the sample row of «Columns» fits every column of its list in 600 px. Its values
 *  end in «…», and where there are many, a heading breaks inside; which ones depends on what the first row says. */
const ofPreview = (list: string, kind: string, box: string): DeclaredWindow => ({ window: `«Columns», ${list}`, kind, box, issue: PREVIEW });
export const DECLARED_WINDOWS: readonly DeclaredWindow[] = [
  ofPreview('', 'ellipsis', 'span.data-table__text'),
  ofPreview('', 'split-word', 'th'),
  ofPreview('kitchen-tickets-columns', 'split-word', 'span.data-table__text'),
];
