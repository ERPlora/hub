// Sales & POS → Sales (SALE-F28; the old `erp-sales-list`): the title «Sales», the period (Today to
// begin with, 7 days, 30 days, All) counted from the hub's business day, the six figures of the period
// (the whole business's or one's own sales'), and the live `sale.sale.list` in a server-side DataTable —
// Date, Number, Customer, Payment, Status («<amount> left to refund» under a sale partly refunded),
// Total —, search «Search no. or customer…», the filters behind the table's funnel, 50 a page.
// The list re-runs by itself on charges, voids and refunds: nothing here refetches. Its row actions are in
// SalesPage.actions.test.ts.
import { EmptyState, formatDateTime } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { saleRow as row } from '../__tests__/sale-row';
import { business, BYE, EMPLOYEE, errorFrame, flush, POLISH } from '../__tests__/mount-sale';
import { EMPTY, filterFromSecondPage, fixedClockEachTest, OP, PAGE, ROWS, setup, TODAY } from '../__tests__/sales-page';
import { itReadsAmountFiltersAsTheHub } from '../../../../base/frontend/__tests__/amount-filter';
import SalesKpis from '../components/sales/SalesKpis.vue';
import { plain } from '../lib/format';
import SalesWeek from '../components/sales/SalesWeek.vue';
import source from './SalesPage.vue?raw';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutTables } from '../../../../frontend/testing/table-box';

fixedClockEachTest();

describe('SalesPage: the screen', () => {
  it('is «Sales» of Sales & POS, with its tabs', async () => {
    const s = await setup();
    const page = s.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Sales & POS');
    expect(page.props('tabsLabel')).toBe('Sales & POS sections');
    expect((page.props('tabs') as Array<{ id: string }>).map((tab) => tab.id)).toEqual(['pos', 'sales', 'quick-notes', 'departments', 'settings']);
    expect(s.find('sales-title').text()).toBe('Sales');
  });

  it('follows today’s sales, newest first, 50 from the first', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ ...TODAY, sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.find('sales-table-loading').exists()).toBe(true);
    await s.show(PAGE);
    expect(s.table().props()).toMatchObject({
      serverSide: true,
      searchable: true,
      testid: 'sales-table',
      total: 5,
      pageSize: 50,
      pageSizeChooser: false,
      rowClickable: true,
      sort: 'created_at',
      sortDir: 'desc',
    });
    expect(s.prop('searchPlaceholder')).toBe('Search no. or customer…');
    expect(s.prop('entityLabel')).toEqual({ one: 'sale', many: 'sales' });
  });

  it('paints Date, Number, Customer, Payment, Status and Total', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop<Array<{ key: string; label: string; sortable?: boolean }>>('columns').map((c) => [c.key, c.label, c.sortable])).toEqual([
      ['created_at', 'Date', true],
      ['number', 'Number', true],
      ['customer_name', 'Customer', true],
      ['payment_method_name', 'Payment', true],
      ['status', 'Status', true],
      ['total', 'Total', true],
      ['refunded_total', 'Refunded', undefined],
      ['refundable_total', 'Left to refund', undefined],
    ]);
    const when = plain(formatDateTime('2026-10-14T10:05:00Z', 'en', { timeZone: 'Europe/Madrid' }));
    expect(s.cells(0).slice(0, 6)).toEqual([when, '20261014-0001', 'Lucía Pérez', 'Cash', 'Completed', '€12.50']);
    expect(s.cells(1).slice(2, 5)).toEqual(['—', 'Card', 'Voided']);
    expect(s.cells(2)[4]).toBe('Refunded');
    expect(s.cells(3)[4]).toBe('Completed €5.00 left to refund');
  });

  it('its date and time name each sale, also for its actions', async () => {
    const s = await setup();
    await s.show(PAGE);
    const when = formatDateTime(ROWS[0].created_at, 'en', { timeZone: 'Europe/Madrid' });
    expect(columnHeaders(s.wrapper)[0]).toBe('Date');
    expect(s.wrapper.find(`[aria-label="Document: ${when}"]`).exists()).toBe(true);
  });
});

describe('SalesPage: a narrower list', () => {
  afterEach(() => vi.restoreAllMocks());

  it('gives up the number first, then payment and customer; the status and the total stay beside the date', async () => {
    layOutTables(560);
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Date', 'Status', 'Total']);
    expect(Object.keys(await openRow(s.wrapper, 's1'))).toEqual(['Number', 'Customer', 'Payment']);
  });

  it('on a tablet, only the number waits under the row', async () => {
    layOutTables(786);
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Date', 'Customer', 'Payment', 'Status', 'Total']);
  });
});

describe('SalesPage: the money of each sale (flow business-currency)', () => {
  it('a sale charged in złoty keeps them in its row while the business is now in euros', async () => {
    const s = await setup({ business: business() });
    await s.show({ ...PAGE, rows: [row('s1', { currency: 'PLN', currency_decimals: 2, total: 1250 })], total: 1 });
    expect(s.cells(0)[5]).toBe('zł 12.50');
  });

  it('«Total» is typed in the business’s currency: yen without decimals reach the server as they are', async () => {
    const s = await setup({ business: business({ ...POLISH, currency: 'JPY', currency_decimals: 0 }) });
    s.table().vm.$emit('update:filters', { total_min: '1000' });
    await flush();
    expect(s.list().at(-1)).toMatchObject({ total_min: 1000 });
  });
});

describe('SalesPage: the period (SALE-F28 step 1)', () => {
  it('is Today, 7 days, 30 days or All, Today to begin with', async () => {
    const s = await setup();
    const segment = s.find('sales-range');
    expect([segment.attributes('aria-label'), (segment.element as HTMLElement & { value?: unknown }).value]).toEqual(['Period', 'today']);
    expect(['today', 'week', 'month', 'all'].map((p) => s.chip(p))).toEqual(['Today', '7 days', '30 days', 'All']);
  });

  it('counts back from the business’s day, for the rows and the figures, from the first page', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 120 });
    await s.find('sales-table-page-next').trigger('click');
    await flush();
    await s.period('week');
    expect(s.list()).toEqual([{ date_from: '2026-10-08', date_to: '2026-10-14', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.paramsOf('sale.sale.stats')).toEqual([{ date_from: '2026-10-08', date_to: '2026-10-14' }]);
    await s.period('all');
    expect(s.list()).toEqual([{ sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.paramsOf('sale.sale.stats')).toEqual([{}]);
  });

  it('«7 days» adds what was sold each of those days, under the figures (SALE-F28)', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.paramsOf('sale.sale.last_7_days')).toEqual([]);
    await s.period('week');
    expect(s.paramsOf('sale.sale.last_7_days')).toEqual([{}]);
    expect(s.wrapper.findComponent(SalesWeek).exists()).toBe(true);
    await s.period('month');
    expect(s.wrapper.findComponent(SalesWeek).exists()).toBe(false);
  });

  it('a business whose day it cannot read says the periods count from this device’s day', async () => {
    const s = await setup({ business: null });
    expect(s.find('sales-business-day-error').exists()).toBe(false);
    s.call.push(errorFrame(s.subId('base.business.get'), 'base.boom'));
    await flush();
    await s.period('month');
    expect(s.find('sales-business-day-error').text()).toBe("Could not read the business day: the periods count from this device's day.");
    expect(s.list()[0]).toMatchObject({ date_from: '2026-09-15', date_to: '2026-10-14' });
  });

  it('left open past midnight, «Today» moves to the new day by itself, for the rows and the figures', async () => {
    vi.useRealTimers(); // the clock of every test fakes the date alone: this one ticks each minute too
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-10-14T21:59:30Z')); // 23:59:30 in Madrid
    const s = await setup();
    expect(s.list()[0]).toMatchObject(TODAY);
    vi.advanceTimersByTime(60_000);
    await flush();
    await s.reopen();
    const tomorrow = { date_from: '2026-10-15', date_to: '2026-10-15' };
    expect(s.list()[0]).toMatchObject(tomorrow);
    expect(s.paramsOf('sale.sale.stats')).toEqual([tomorrow]);
  });
});

describe('SalesPage: the figures (SALE-F28 step 2)', () => {
  it('whoever reads the sales gets the six figures of the period', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(SalesKpis).props('bounds')).toEqual(TODAY);
    expect(s.paramsOf('sale.sale.stats')).toEqual([TODAY]);
  });

  it('an employee too: the server counts the sales they see, theirs', async () => {
    const s = await setup({ session: EMPLOYEE });
    expect(s.wrapper.findComponent(SalesKpis).props('bounds')).toEqual(TODAY);
    expect(s.paramsOf('sale.sale.stats')).toEqual([TODAY]);
    expect(s.list()).toHaveLength(1);
  });
});

describe('SalesPage: search, filters, sort and pages', () => {
  it('searches on the server; an empty answer says «No sale matches…», no sale at all «No sales yet.»', async () => {
    const s = await setup();
    await s.show(EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No sales yet.');
    s.table().vm.$emit('update:search', ' 0007 ');
    await flush();
    expect(s.list()).toEqual([{ ...TODAY, search: '0007', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    await s.showOnNewStream(EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No sale matches your search or filters.');
  });

  it('filters by status, payment and total (cents) on the server, from the first page', async () => {
    const s = await setup();
    await filterFromSecondPage(s);
    expect(s.list()).toEqual([
      { status: 'voided', payment_method_name: 'Cash', total_min: 1000, total_max: 1250, ...TODAY, sort: 'created_at', dir: 'desc', limit: 50, offset: 0 },
    ]);
    // The figures are the period's: the filters narrow the rows only.
    expect(s.paramsOf('sale.sale.stats')).toEqual([TODAY]);
  });

  it('a date range replaces the period, for the rows and the figures; picking a period drops it', async () => {
    const s = await setup();
    await s.filter({ date_from: '2026-10-01', date_to: '2026-10-05' });
    expect(s.list()[0]).toMatchObject({ date_from: '2026-10-01', date_to: '2026-10-05' });
    expect(s.paramsOf('sale.sale.stats')).toEqual([{ date_from: '2026-10-01', date_to: '2026-10-05' }]);
    // No chip lit (Vue writes '' for an absent value: no button has it).
    expect((s.find('sales-range').element as HTMLElement & { value?: unknown }).value ?? '').toBe('');
    await s.period('today');
    expect(s.list()[0]).toMatchObject(TODAY);
    expect(s.prop('filters')).toEqual({});
  });

  it('picking a period drops only the date range: the other filters stay', async () => {
    const s = await setup();
    await s.filter({ status: 'voided', date_from: '2026-10-01' });
    await s.period('week');
    expect(s.prop('filters')).toEqual({ status: 'voided' });
    // 7 days back from this device's day (no business day answered here): the period rules again.
    expect(s.list()[0]).toMatchObject({ status: 'voided', date_from: '2026-10-08', date_to: '2026-10-14' });
  });

  it('filters behind the table funnel, on their columns: date, payment (searched), status and total (as typed)', async () => {
    const s = await setup();
    await s.show(PAGE);
    type Filter = { type: string; keys?: string[]; amount?: boolean; options?: Array<{ value: string; label: string }>; load?: (q: string) => Promise<unknown> };
    const columns = s.prop<Array<{ key: string; label: string; filter?: Filter }>>('columns');
    expect(columns.filter((c) => c.filter).map((c) => [c.label, c.filter?.type, c.filter?.keys, c.filter?.amount])).toEqual([
      ['Date', 'daterange', ['date_from', 'date_to'], undefined],
      ['Payment', 'lookup', undefined, undefined],
      ['Status', 'select', undefined, undefined],
      ['Total', 'range', ['total_min', 'total_max'], true],
    ]);
    expect(columns.find((c) => c.key === 'status')?.filter?.options).toEqual([
      { value: 'completed', label: 'Completed' },
      { value: 'voided', label: 'Voided' },
      { value: 'refunded', label: 'Refunded' },
    ]);
    // «Payment» asks the server for the methods its sales may have been paid with (never a box of free text), offered at
    // the till or not: the name read, the stored one sent.
    s.answer(200, { rows: [{ name: 'Cash', display_name: 'Efectivo' }], total: 1, limit: 20, offset: 0 });
    const payment = columns.find((c) => c.key === 'payment_method_name')?.filter;
    expect(await payment?.load?.('efe')).toEqual([{ value: 'Cash', label: 'Efectivo' }]);
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/sale/sales/payment_methods', query: { search: 'efe', limit: '20' } });
  });

  it('the funnel panel applies on «Apply» and counts the filtered columns', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.find('sales-table-filters-toggle').trigger('click');
    await flush();
    const panel = s.find('sales-table-filters-panel');
    const set = (name: string, event: string, value: string) =>
      panel.get(`[data-testid="sales-table-filter-${name}"]`).element.dispatchEvent(new CustomEvent(event, { detail: { value } }));
    set('status', 'ionChange', 'refunded');
    set('total_min', 'ionInput', '5');
    set('total_max', 'ionInput', '20,5');
    await flush();
    expect(s.list(), 'the panel edits a draft: nothing is asked before «Apply»').toEqual([{ ...TODAY, sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    await panel.get('[data-testid="sales-table-filters-apply"]').trigger('click');
    await flush();
    await s.reopen();
    expect(s.list()).toEqual([{ status: 'refunded', total_min: 500, total_max: 2050, ...TODAY, sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.find('sales-table-filters-count').text()).toBe('2');
  });

  it('an amount it cannot read, or a «to» day before its «from», is said under it, does not filter and leaves the period', async () => {
    const s = await setup();
    await s.show(EMPTY);
    expect(s.prop('filterErrors')).toEqual({});
    await s.filter({ total_max: 'doce', date_from: '2026-10-14', date_to: '2026-10-01' });
    expect(s.prop('filterErrors')).toEqual({
      total_max: 'This is not an amount. Type a figure, for example 12.50.',
      date_to: 'The end date cannot be before the start date.',
    });
    expect(s.list()).toEqual([{ ...TODAY, sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect((s.find('sales-range').element as HTMLElement & { value?: unknown }).value).toBe('today');
    await s.show(EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No sales yet.');
  });

  it('a filter the server refused is said under it, and the rows stay', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.call.push(`event: error\ndata: ${JSON.stringify({ id: s.subId(OP), error: { code: 'invalid_field', message: 'Invalid', fields: { total_min: 'Too big.' } } })}\n\n`);
    await flush();
    expect(s.prop('filterErrors')).toEqual({ total_min: 'Too big.' });
    expect(s.prop('error')).toBeUndefined();
  });

  it('sorts on the server by any column, from the first page', async () => {
    const s = await setup();
    s.table().vm.$emit('sortChange', { sort: 'total', dir: 'asc' });
    await flush();
    expect(s.list()).toEqual([{ ...TODAY, sort: 'total', dir: 'asc', limit: 50, offset: 0 }]);
  });

  it('«Load more» never asks for more than 100 rows at once (windows of 100, each live)', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 400 });
    s.table().vm.$emit('loadMore');
    await flush();
    s.table().vm.$emit('loadMore');
    await flush();
    await s.reopen();
    expect(s.list().map((p) => [p.limit, p.offset])).toEqual([
      [100, 0],
      [50, 100],
    ]);
    expect(s.list().every((p) => (p.limit as number) <= 100)).toBe(true);
  });
});

describe('SalesPage: the states of the screen', () => {
  it('on an error the table says so with Retry', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'sale.boom'));
    await flush();
    expect(s.prop('error')).toBe('msg sale.boom');
    expect(s.wrapper.get('[data-role="load-error"]').text()).toContain('The sales could not be loaded');
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.find('sales-table-retry').trigger('click');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('when the app is not active, or the person may not look, says so instead of the table', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'app_inactive'));
    await flush();
    expect(s.find('sales-inactive').text()).toContain('This app is not active in this business.');
    expect(s.table().exists()).toBe(false);
    const f = await setup();
    f.call.push(errorFrame(f.subId(OP), 'permission_denied'));
    await flush();
    expect(f.find('sales-forbidden').text()).toContain('You do not have permission.');
  });

  it('while the stream reconnects keeps the rows and shows «Reconnecting…»', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.call.push(BYE);
    await flush();
    expect(s.find('sales-reconnecting').text()).toContain('Reconnecting…');
    expect(s.rows()).toHaveLength(5);
  });
});

describe('SalesPage: the rest', () => {
  it('has no OutfitKit tag', () => {
    expect(source).not.toMatch(/<ok[-]/);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(PAGE);
    expect(s.find('sales-title').text()).toBe('Ventas');
    expect(s.find('sales-range').attributes('aria-label')).toBe('Periodo');
    expect(['today', 'week', 'month', 'all'].map((p) => s.chip(p))).toEqual(['Hoy', '7 días', '30 días', 'Todo']);
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Fecha', 'Número', 'Cliente', 'Pago', 'Estado', 'Total', 'Devuelto', 'Por devolver']);
    expect(s.cells(3).slice(4, 6)).toEqual(['Completada Por devolver 5,00 €', '12,50 €']);
    expect(s.prop<Array<{ label: string }>>('actions').map((a) => a.label)).toEqual(['Documento', 'Reimprimir', 'Emitir ahora', 'Anular', 'Devolver']);
    expect(s.prop('searchPlaceholder')).toBe('Buscar número o cliente…');
    expect(s.prop('labels')).toMatchObject({ loading: 'Cargando…', loadError: 'No se pudieron cargar las ventas', retry: 'Reintentar' });
    type Column = { key: string; filter?: { options?: Array<{ label: string }> } };
    expect(s.prop<Column[]>('columns').find((c) => c.key === 'status')?.filter?.options?.map((o) => o.label)).toEqual(['Completada', 'Anulada', 'Devuelta']);
    await s.filter({ total_min: 'mil', date_from: '2026-10-14', date_to: '2026-10-01' });
    expect(s.prop('filterErrors')).toEqual({
      total_min: 'Esto no es un importe. Escribe una cifra, por ejemplo 12,50.',
      date_to: 'La fecha final no puede ser anterior a la inicial.',
    });
  });
});

describe('SalesPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('SalesPage: «Total» is read as every amount of the Hub', () => {
  itReadsAmountFiltersAsTheHub({
    ends: ['total_min', 'total_max'],
    params: ['total_min', 'total_max'],
    async open(money) {
      const s = await setup({ business: business({ currency: money.currency, currency_decimals: money.decimals }) });
      await s.show(PAGE);
      return { filter: s.filter, query: () => s.list().at(-1) as Record<string, unknown>, says: () => s.prop('filterErrors') };
    },
  });
});
