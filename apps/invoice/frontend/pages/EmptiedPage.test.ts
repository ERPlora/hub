// Invoicing → Invoices, Quotes and Series: a page of the list emptied elsewhere steps back.
import { afterEach, describe } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import InvoicesPage from './InvoicesPage.vue';
import QuotesPage from './QuotesPage.vue';
import SeriesPage from './SeriesPage.vue';
import { itStepsBackFromAnEmptiedPage } from '../../../../frontend/testing/emptied-page';

afterEach(() => {
  document.body.innerHTML = '';
});

const SCREENS = [
  { name: 'Invoices', page: InvoicesPage, path: '/invoice/invoices', list: 'invoice.invoice.list' },
  { name: 'Quotes', page: QuotesPage, path: '/invoice/quotes', list: 'invoice.quote.list' },
  { name: 'Series', page: SeriesPage, path: '/invoice/series', list: 'invoice.series.list' },
] as const;

describe.each(SCREENS)('$name', (screen) => {
  itStepsBackFromAnEmptiedPage({ ...screen, mount: (path) => mountInvoice(screen.page, { path }) });
});
