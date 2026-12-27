// The cuts the walk of every screen (screens-text-fits.spec.ts) has already seen and that wait on their issue, in each
// language: still measured, and the walk fails as well when one no longer shows, so its line goes with its fix.
import type { DeclaredCut } from './declared-cuts';
import type { Language } from './text-fits-table';

const FISCAL = 'hub#4732';
const WINDOWS = 'hub#4985';
const largest = (screen: string, kind: string, text: string, issue = FISCAL): DeclaredCut => ({ screen, size: '360-120', kind, text, issue });

const PRODUCT_CHOSEN = '/inventory/products · window of its «+» 1, chosen in its pickers';
const TICKET_CHOSEN = '/kitchen/tickets · window of its «+» 1, chosen in its pickers';
const TIP_RULE = '/tip/split · window of its «+» 1';
const DISH = 'Croquetas caseras de jamón ibérico de bellota';

export const DECLARED: Readonly<Record<Language, readonly DeclaredCut[]>> = {
  es: [
    largest('/verifactu/config', 'ellipsis', 'Nombre y apellidos de quien firma'),
    largest(PRODUCT_CHOSEN, 'ellipsis', 'Busca una categoría para añadirla', WINDOWS),
    largest(TICKET_CHOSEN, 'ellipsis', DISH, WINDOWS),
    largest(TIP_RULE, 'ellipsis', 'Puntos', WINDOWS),
  ],
  en: [
    largest(TICKET_CHOSEN, 'ellipsis', DISH, WINDOWS),
    largest(TIP_RULE, 'ellipsis', 'Points', WINDOWS),
  ],
};

/** The same for the screens of text-fits-records.ts, walked in Spanish. */
export const DECLARED_SHEETS: readonly DeclaredCut[] = [];
