// The cuts the walk of every screen (screens-text-fits.spec.ts) has already seen and that wait on their issue, in each
// language: still measured, and the walk fails as well when one no longer shows, so its line goes with its fix.
import type { DeclaredCut } from './declared-cuts';
import type { Language } from './text-fits-table';

const CLASS = 'hub#3631';
const largest = (screen: string, kind: string, text: string): DeclaredCut => ({ screen, size: '360-120', kind, text, issue: CLASS });

export const DECLARED: Readonly<Record<Language, readonly DeclaredCut[]>> = {
  es: [
    largest('/invoice/invoices/new', 'cut', '22/12/2026'),
    largest('/verifactu/config', 'ellipsis', 'Nombre y apellidos de quien firma'),
  ],
  en: [
    largest('/invoice/invoices/new', 'cut', '12/22/2026'),
    largest('/invoice/invoices/new', 'ellipsis', 'Payment method'),
  ],
};
