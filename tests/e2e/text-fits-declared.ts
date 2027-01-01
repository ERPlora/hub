// The cuts the walks of the texts (screens-text-fits.spec.ts, windows-text-fits.spec.ts) have already seen and that wait
// on their issue, in each language: still measured, and the walk fails as well when one no longer shows, so its line goes
// with its fix.
import type { DeclaredCut, DeclaredWindow } from './declared-cuts';
import type { Language } from './text-fits-table';

type Declared<Line> = Readonly<Record<Language, readonly Line[]>>;

const FISCAL = 'hub#4732';
const PREVIEW = 'hub#5419';
const ofConfig = (size: string, kind: string, text: string): DeclaredCut => ({ screen: '/verifactu/config', size, kind, text, issue: FISCAL });

export const DECLARED: Declared<DeclaredCut> = {
  es: [ofConfig('360-120', 'ellipsis', 'Nombre y apellidos de quien firma')],
  en: [ofConfig('375', 'split-word', '24-72')],
};

/** The same for the screens of text-fits-records.ts, walked in Spanish. */
export const DECLARED_SHEETS: readonly DeclaredCut[] = [];

/** The same for the screen of one record: the number in the events of a VeriFactu record. Whether it breaks depends on the
 *  time written before it, so at no size nor language is it sure to show. */
export const DECLARED_RECORDS: readonly DeclaredWindow[] = [{ window: 'a record of VeriFactu', kind: 'split-word', box: 'li', issue: FISCAL }];

/** The sample row of «Columns» fits every column of its list in 600 px: its values end in «…», and where there are many,
 *  a heading or a code breaks inside. */
const ELLIPSIS: DeclaredWindow = { window: '«Columns», ', kind: 'ellipsis', box: 'span.data-table__text', issue: PREVIEW };
const broken = (list: string, box: string): DeclaredWindow => ({ window: `«Columns», ${list}-columns`, kind: 'split-word', box, issue: PREVIEW });
const IN_BOTH = [ELLIPSIS, broken('kitchen-tickets', 'span.data-table__text'), broken('ob-bookings', 'th'), broken('tax-rules', 'th')];

/** The same for the windows of the lists. */
export const DECLARED_WINDOWS: Declared<DeclaredWindow> = { es: IN_BOTH, en: [...IN_BOTH, broken('verifactu-records', 'th')] };
