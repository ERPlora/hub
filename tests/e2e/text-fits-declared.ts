// The cuts the walk of every screen (screens-text-fits.spec.ts) has already seen and that wait on their issue, in each
// language: still measured, and the walk fails as well when one no longer shows, so its line goes with its fix.
import type { DeclaredCut } from './declared-cuts';
import type { Language } from './text-fits-table';

const CLASS = 'hub#3631';
const largest = (screen: string, kind: string, text: string): DeclaredCut => ({ screen, size: '360-120', kind, text, issue: CLASS });
/** A supplier's name beside its last column on a phone breaks at a syllable, with a hyphen, only where the browser has
 *  the dictionary of the page's language: the walk's Chrome has none, and breaks it at any letter. */
const suppliers = (atPhone: string[], atLargest: string[]): DeclaredCut[] => [
  ...atPhone.map((text) => ({ screen: '/expense/suppliers', size: '375', kind: 'split-word', text, issue: CLASS })),
  ...atLargest.map((text) => largest('/expense/suppliers', 'split-word', text)),
];
const SUPPLIERS = suppliers(['Comercializadora', 'Distribuciones', 'Mediterráneo', 'Kaffeemaschinen'], ['Comercializadora', 'Kaffeemaschinen']);

export const DECLARED: Readonly<Record<Language, readonly DeclaredCut[]>> = {
  es: [
    largest('/customer/customers', 'ellipsis', 'Buscar nombre o teléfono…'),
    largest('/kitchen/tickets', 'ellipsis', 'Buscar comanda o destino…'),
    largest('/whatsapp_inbox/inbox', 'ellipsis', 'Filtrar contacto o teléfono…'),
    largest('/invoice/invoices/new', 'cut', '22/12/2026'),
    largest('/kitchen/settings', 'split-word', 'Campanilla'),
    largest('/staff/members', 'split-word', 'pendientes'),
    largest('/verifactu/config', 'ellipsis', 'Nombre y apellidos de quien firma'),
    ...SUPPLIERS,
  ],
  en: [
    largest('/kitchen/tickets', 'ellipsis', 'Search ticket or destination…'),
    largest('/online_booking/bookings', 'ellipsis', 'Search customer or phone…'),
    largest('/tax/rules', 'ellipsis', 'Search category or country…'),
    largest('/invoice/invoices/new', 'cut', '12/22/2026'),
    largest('/invoice/invoices/new', 'ellipsis', 'Payment method'),
    ...SUPPLIERS,
  ],
};
