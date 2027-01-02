// Invoicing → Quotes (INVOICE-F31, F28, F29, F32): the live `invoice.quote.list` in a server-side DataTable — Number,
// Customer, Total, Status (an expired one says so), Date, Valid until —, the newest first, 50 a page, search «Search
// quotes…» and the status and date filters on their columns. A row, or «View», opens its quote; «+», for whoever
// makes quotes, opens «New quote»; the numbering button, for whoever keeps the numbering, opens «Quote numbering».
// Every state of the screen.
import { EmptyState } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, downloadList, listQueryOf, offeredListTools, openRow, provideListTools } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { liveTable } from '../__tests__/live-table';
import { flush, type MountOptions, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import QuoteNumberingModal from '../components/QuoteNumberingModal.vue';
import { plain } from '../lib/format';
import type { QuoteRowOut } from '../../../../frontend/generated/operation-types/invoice';
import QuotesPage from './QuotesPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone, layOutTables } from '../../../../frontend/testing/table-box';

const OP = 'invoice.quote.list';
const QUOTE_PERMISSIONS = ['invoice.view_quote', 'invoice.add_quote'];
const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, ...QUOTE_PERMISSIONS] });
const LOOKER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_invoice', 'invoice.view_quote'] });

const quote = (number: string, over: Partial<QuoteRowOut> = {}): QuoteRowOut => ({
  id: number,
  number,
  status: 'pending',
  expired: false,
  // What the server says the list shows: expired when it is, else the status it keeps.
  shown_status: over.shown_status ?? (over.expired ? 'expired' : (over.status ?? 'pending')),
  date: '2026-11-20',
  valid_until: '2026-12-20',
  customer_id: null,
  customer_name: 'Reformas Lema SL',
  base_amount: 80000,
  tax_amount: 16800,
  total_amount: 96800,
  currency: 'EUR',
  currency_decimals: 2,
  ...over,
});

const PAGE = {
  rows: [quote('PRE-2026-000002', { expired: true }), quote('PRE-2026-000001', { status: 'accepted', customer_name: 'Bodas Mar' })],
  total: 2,
  limit: 50,
  offset: 0,
};

async function setup(options: MountOptions = {}) {
  const m = await mountInvoice(QuotesPage, { path: '/invoice/quotes', session: MAKER, ...options });
  const call = await m.live();
  const list = liveTable(m, 'quote-list-row');
  const show = (page: unknown) => m.result(OP, page);
  return { ...m, ...list, call, show };
}

type Column = { key: string; label: string; format?: (value: unknown, row: QuoteRowOut) => string };

describe('QuotesPage', () => {
  it('follows invoice.quote.list, the newest first, 50 from the first', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'date', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Invoicing');
    expect(s.prop('loading')).toBe(true);
  });

  it('paints its six columns, an expired quote saying so', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop('total')).toBe(2);
    const columns = s.prop<Column[]>('columns');
    expect(columns.map((c) => [c.key, c.label])).toEqual([
      ['number', 'Number'],
      ['customer_name', 'Customer'],
      ['total_amount', 'Total'],
      ['status', 'Status'],
      ['date', 'Date'],
      ['valid_until', 'Valid until'],
    ]);
    const text = (row: QuoteRowOut) => columns.map((c) => plain(c.format ? c.format(row[c.key as keyof QuoteRowOut], row) : String(row[c.key as keyof QuoteRowOut])));
    expect(text(PAGE.rows[0])).toEqual(['PRE-2026-000002', 'Reformas Lema SL', '€968.00', 'Expired', '11/20/2026', '12/20/2026']);
    expect(text(PAGE.rows[1])[3]).toBe('Accepted');
    expect(s.wrapper.findAll('[data-testid="quote-list-status"]').map((pill) => pill.text())).toEqual(['Expired', 'Accepted']);
  });

  it('filters by status and by date on their columns, and searches by number or customer', async () => {
    const s = await setup();
    const columns = s.prop<Array<{ key: string; filter?: { type: string; keys?: string[]; options?: { value: string; label: string }[] } }>>('columns');
    expect(columns.find((c) => c.key === 'status')?.filter?.options?.map((o) => o.label)).toEqual(['Draft', 'Pending', 'Expired', 'Accepted', 'Rejected', 'Partially invoiced', 'Invoiced']);
    expect(columns.find((c) => c.key === 'date')?.filter).toEqual({ type: 'daterange', keys: ['date_from', 'date_to'] });
    expect(s.prop('searchPlaceholder')).toBe('Search quotes…');
    await s.emit('update:filters', { status: 'expired', date_from: '2026-11-01' });
    expect(s.params(OP).at(-1)).toMatchObject({ status: 'expired', date_from: '2026-11-01', offset: 0 });
  });

  it('opens a quote from its row and from «View»', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.emit('row-click', PAGE.rows[0]);
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/quotes/PRE-2026-000002');
    await s.emit('action', { actionId: 'view', row: PAGE.rows[1] });
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/quotes/PRE-2026-000001');
  });

  it('«+» opens the sheet of a new quote, and the numbering button «Quote numbering»', async () => {
    const s = await setup();
    expect(s.prop('addable')).toBe(true);
    await s.emit('add');
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/quotes/new');
    const numbering = s.find('quote-numbering-open');
    expect([numbering.attributes('aria-label'), numbering.attributes('title')]).toEqual(['Quote numbering', 'Quote numbering']);
    expect(numbering.text()).toBe('');
    await numbering.trigger('click');
    expect(s.wrapper.findComponent(QuoteNumberingModal).props('open')).toBe(true);
  });

  it('whoever may only look gets no «+» and no numbering button', async () => {
    const s = await setup({ session: LOOKER });
    expect(s.prop('addable')).toBe(false);
    expect(s.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['view']);
    expect(s.find('quote-numbering-open').exists()).toBe(false);
  });

  it('says it is empty, or that a search found nothing', async () => {
    const s = await setup();
    await s.show({ rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No quotes yet.');
    s.table().vm.$emit('update:search', 'zzz');
    await flush();
    await s.show({ rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('says why it could not load, with Retry', async () => {
    const s = await setup();
    await s.fail(OP);
    expect(s.prop('error')).toBe('msg invoice.boom');
    expect(s.prop<Record<string, string>>('labels')).toMatchObject({ loadError: 'The quotes could not be loaded', retry: 'Retry' });
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.find('quote-list-retry').trigger('click');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('says it in Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(PAGE);
    expect(s.prop<Column[]>('columns').map((c) => c.label)).toEqual(['Número', 'Cliente', 'Total', 'Estado', 'Fecha', 'Válido hasta']);
    expect(s.wrapper.findAll('[data-testid="quote-list-status"]').map((pill) => pill.text())).toEqual(['Caducado', 'Aceptado']);
    expect(s.prop('searchPlaceholder')).toBe('Buscar presupuestos…');
  });
});

describe('QuotesPage: a narrower list', () => {
  afterEach(() => vi.restoreAllMocks());

  it('on a phone, keeps the total beside the number; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Number', 'Total']);
    expect(Object.keys(await openRow(s.wrapper, 'PRE-2026-000002'))).toEqual(['Customer', 'Status', 'Date', 'Valid until']);
  });

  it('on a tablet, only «Valid until» waits under the row', async () => {
    layOutTables(786);
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Number', 'Customer', 'Total', 'Status', 'Date']);
  });
});

describe('QuotesPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('QuotesPage: «Download»', () => {
  it('downloads the quotes with the filters, the search and the order the list has set, each status as it shows it', async () => {
    const exportList = vi.fn(async () => undefined);
    const s = await setup({ provide: provideListTools({ exportList }) });
    await s.show(PAGE);
    await s.emit('update:filters', { status: 'expired', date_from: '2026-11-01' });
    await s.emit('update:search', ' lema ');
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'invoice.quote.list',
      params: { status: 'expired', date_from: '2026-11-01', search: 'lema', sort: 'date', dir: 'desc' },
    });
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(exportList).toHaveBeenCalledWith(request);
    expect(request.columns.find((column) => column.label === 'Status')).toMatchObject({
      key: 'shown_status',
      options: { pending: 'Pending', expired: 'Expired', accepted: 'Accepted' },
    });
  });
});
