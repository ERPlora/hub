// Invoicing (INVOICE-F12, F13, F17, F36): an issued invoice and a saved quote are their own page, with «Copy link» in
// the bar for whoever sees them; a new quote has no address yet. A series opens in its window over Series at an
// address of its own (`open=<id>&modal=record`), read by its id when the list does not show it.
import { CopyLinkButton } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { INVOICE, setup as mountInvoicePage } from '../__tests__/invoice-document';
import { ACCOUNTANT, business, EMPLOYEE, type MountOptions, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import { series } from '../__tests__/series';
import { NO_TEMPLATES } from '../__tests__/template';
import SeriesFormModal from '../components/SeriesFormModal.vue';
import type { SeriesDetailOut, SeriesOut } from '../../../../frontend/generated/operation-types/invoice';
import QuoteSheetPage from './QuoteSheetPage.vue';
import SeriesPage from './SeriesPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const ROWS = [series('FACT', { display_name: 'Invoices', current_number: 12, is_default: true }), series('TICKET', { invoice_type: 'F2', display_name: 'POS tickets' })];
const RECT: SeriesDetailOut = { ...series('RECT', { invoice_type: 'R1', display_name: 'Rectifying' }), label: 'RECT · 2026 · Rectifying' };

describe('Series: the series open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress<SeriesOut>({
    mount: async (options: MountOptions) => {
      const m = await mountInvoice(SeriesPage, { path: '/invoice/series', ...options });
      await m.live();
      await m.result('invoice.series.list', { rows: ROWS, total: ROWS.length, limit: 50, offset: 0 });
      return m;
    },
    rows: ROWS,
    elsewhere: RECT,
    detail: '/api/invoice/series/detail',
    query: (id) => ({ series_id: id }),
    link: (id) => `/invoice/series?open=${id}&modal=record`,
    window: SeriesFormModal,
    prop: 'series',
    reader: EMPLOYEE,
  });
});

const copyLink = (m: { wrapper: Awaited<ReturnType<typeof mountInvoice>>['wrapper'] }) =>
  m.wrapper.findComponent(AppPage).findComponent(CopyLinkButton);

describe('InvoiceDocumentPage: the invoice at its own address', () => {
  it('«Copy link» is in the bar once the invoice is on screen, also for whoever only looks', async () => {
    const m = await mountInvoicePage({ session: ACCOUNTANT });
    expect(copyLink(m).exists()).toBe(false);
    await m.show(INVOICE);
    expect(copyLink(m).attributes('data-testid')).toBe('invoice-document-copy-link');
  });
});

describe('QuoteSheetPage: the saved quote at its own address', () => {
  const LOOKER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_invoice', 'invoice.view_quote'] });
  const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });

  async function quoteSheet(id: string | undefined, session = MAKER) {
    const m = await mountInvoice(QuoteSheetPage, { path: id ? `/invoice/quotes/${id}` : '/invoice/quotes/new', props: id ? { id } : {}, session });
    await m.live();
    await m.result('base.business.get', business());
    await m.result('invoice.quote.line_defaults', { tax_rate: '21.00' });
    return m;
  }

  it('«Copy link» is in the bar once the quote is on screen, also for whoever only looks', async () => {
    const m = await quoteSheet('q1', LOOKER);
    expect(copyLink(m).exists()).toBe(false);
    await m.result('invoice.quote.get', QUOTE);
    expect(copyLink(m).attributes('data-testid')).toBe('quote-sheet-copy-link');
  });

  it('a new quote has no address yet, and no «Copy link»', async () => {
    const m = await quoteSheet(undefined);
    await m.result('invoice.template.list', NO_TEMPLATES);
    expect(copyLink(m).exists()).toBe(false);
  });
});
