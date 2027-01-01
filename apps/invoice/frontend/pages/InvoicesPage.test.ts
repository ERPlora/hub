// Invoicing → Invoices (INVOICE-F16, F19, F03, F08; the old `erp-invoice-list`): the live
// `invoice.invoice.list` in a server-side DataTable — Number, Customer, Total, Status, Date, Type —, the last
// issued first, 50 a page, search «Search invoices…» and the filters behind the table's funnel. A row opens its invoice; «Mark
// as paid» only where it applies and for whoever may issue; «Rectify» only where it applies and for
// whoever may rectify; «+» opens «New manual invoice». Every state of the screen and the tabbar.
import { EmptyState } from '@erplora/ui/components';
import { AppPage, toastError } from '@erplora/ui/shell';
import { columnHeaders, offeredRowActions, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerIssuer,
  business,
  BYE,
  EMPLOYEE,
  errorFrame,
  flush,
  itPaintsTheTabsItsSessionOpens,
  MANAGER,
  POLISH,
} from '../__tests__/mount-invoice';
import { expectAnAdministratorToSetUpTheIssuer, expectIssuerSaidNoMore, expectIssuerToSetUp } from '../__tests__/issuer-notice';
import { itReadsAmountFiltersAsTheHub } from '../../../../base/frontend/__tests__/amount-filter';
import RectifyModal from '../components/RectifyModal.vue';
import { plain } from '../lib/format';
import type { InvoiceRowOut } from '../../../../frontend/generated/operation-types/invoice';
import source from './InvoicesPage.vue?raw';
import { row } from '../__tests__/invoice-row';
import { EMPTY, OP, PAGE, setup } from '../__tests__/invoices-page';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone, layOutTables, measureWords } from '../../../../frontend/testing/table-box';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
beforeEach(() => mocks.confirm.mockReset());

describe('InvoicesPage: the live list', () => {
  it('follows invoice.invoice.list, the last issued first, 50 from the first, until the first result loading', async () => {
    const s = await setup();
    expect(s.params()).toEqual([{ sort: 'issued_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.prop('loading')).toBe(true);
    await s.show(PAGE);
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, testid: 'invoice-list', pageSize: 50, total: 3, rowClickable: true });
    expect(s.prop('searchPlaceholder')).toBe('Search invoices…');
    expect(s.prop('entityLabel')).toEqual({ one: 'invoice', many: 'invoices' });
  });

  it('sits under «Invoicing» with the tabbar of its sections', async () => {
    const s = await setup();
    const page = s.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Invoicing');
    expect((page.props('tabs') as Array<{ id: string }>).map((t) => t.id)).toEqual(['invoices', 'series', 'issuer', 'revenue']);
  });

  it('paints Number, Customer, Total, Status, Date and Type, in that order', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop<Array<{ key: string; label: string; sortable?: boolean }>>('columns').map((c) => [c.key, c.label, !!c.sortable])).toEqual([
      ['number', 'Number', true],
      ['customer_name', 'Customer', true],
      ['total_amount', 'Total', true],
      ['status', 'Status', true],
      ['issue_date', 'Date', true],
      ['invoice_type', 'Type', true],
    ]);
    const text = (i: number) => rowCells(s.wrapper, s.rows()[i].attributes('data-id') ?? '').map(plain);
    expect(text(0).slice(0, 6)).toEqual(['FACT-2026-000002', 'Talleres Pérez SL', '€12.10', 'Issued', '10/14/2026', 'Invoice']);
    expect(text(1).slice(0, 6)).toEqual(['TICKET-2026-000001', '—', '€12.10', 'Paid', '10/14/2026', 'Receipt']);
    expect(text(2).slice(2, 3)).toEqual(['-€12.10']);
  });

  it('an overdue invoice says «Overdue» instead of «Issued», and can still be marked as paid', async () => {
    const s = await setup();
    await s.show({ ...PAGE, rows: [row('FACT-2026-000003', { due_date: '2026-11-13', overdue: true }), row('FACT-2026-000002', { due_date: '2026-12-13' })] });
    const pills = s.wrapper.findAll('[data-testid="invoice-list-status"]');
    expect(pills.map((pill) => [pill.text(), pill.attributes('data-tone')])).toEqual([
      ['Overdue', 'warning'],
      ['Issued', 'info'],
    ]);
    const paid = s.prop<Array<{ id: string; hidden?: (row: InvoiceRowOut) => boolean }>>('actions').find((action) => action.id === 'paid');
    expect(paid?.hidden?.(row('FACT-2026-000003', { overdue: true }))).toBe(false);
    await s.filter({ status: 'overdue' });
    expect(s.params()).toEqual([{ status: 'overdue', sort: 'issued_at', dir: 'desc', limit: 50, offset: 0 }]);
  });

  it('sorts, searches and pages on the server; an empty answer says «No results»', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.emit('sortChange', { sort: 'total_amount', dir: 'asc' });
    expect(s.params()).toEqual([{ sort: 'total_amount', dir: 'asc', limit: 50, offset: 0 }]);
    await s.emit('update:search', '  pérez ');
    expect(s.params()).toEqual([{ search: 'pérez', sort: 'total_amount', dir: 'asc', limit: 50, offset: 0 }]);
    await s.reopen();
    await s.show(EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('the filters travel with the query, from the first page', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.filter({ status: 'paid', total_amount_from: '10' });
    expect(s.params()).toEqual([{ status: 'paid', total_amount_from: 1000, sort: 'issued_at', dir: 'desc', limit: 50, offset: 0 }]);
  });

  it('a total typed with the business’s symbol travels in its cents (flow business-currency)', async () => {
    const s = await setup();
    await s.result('base.business.get', business(POLISH));
    await s.show(PAGE);
    await s.filter({ total_amount_from: '12,50 zł' });
    expect(s.params()).toEqual([{ total_amount_from: 1250, sort: 'issued_at', dir: 'desc', limit: 50, offset: 0 }]);
  });

  it('filters behind the table funnel: total, status, date and type on their columns, then series and source', async () => {
    const s = await setup();
    await s.show(PAGE);
    type Filter = { type: string; key?: string; keys?: string[]; amount?: boolean; maxlength?: number; label?: string; options?: Array<{ value: string; label: string }> };
    const columns = s.prop<Array<{ key: string; label: string; filter?: Filter }>>('columns');
    expect(columns.filter((c) => c.filter).map((c) => [c.label, c.filter?.type, c.filter?.keys, c.filter?.amount])).toEqual([
      ['Total', 'range', ['total_amount_from', 'total_amount_to'], true],
      ['Status', 'select', undefined, undefined],
      ['Date', 'daterange', ['issue_date_from', 'issue_date_to'], undefined],
      ['Type', 'select', undefined, undefined],
    ]);
    expect(columns.find((c) => c.key === 'status')?.filter?.options).toEqual([
      { value: 'issued', label: 'Issued' },
      { value: 'pending', label: 'Still to collect' },
      { value: 'overdue', label: 'Overdue' },
      { value: 'paid', label: 'Paid' },
      { value: 'cancelled', label: 'Cancelled' },
    ]);
    expect(columns.find((c) => c.key === 'invoice_type')?.filter?.options?.map((o) => [o.value, o.label])).toEqual([
      ['F1', 'Invoice (F1)'],
      ['F2', 'Receipt (F2)'],
      ['F3', 'Invoice replacing a receipt (F3)'],
      ['R1', 'Rectifying (R1)'],
      ['R2', 'Rectifying (R2)'],
      ['R3', 'Rectifying (R3)'],
      ['R4', 'Rectifying (R4)'],
      ['R5', 'Rectifying (R5)'],
    ]);
    const fields = s.prop<Filter[]>('filterFields');
    expect(fields.map((f) => [f.key, f.label, f.type, f.maxlength])).toEqual([
      ['series_code', 'Series', 'text', 20],
      ['source_type', 'Source', 'select', undefined],
    ]);
    expect(fields[1].options?.map((o) => o.value)).toEqual(['sale', 'manual', 'substitution', 'rectification', 'refund', 'void']);
  });

  it('every filter of the funnel reaches the server with its own parameter, from the first page', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 120 });
    await s.find('invoice-list-page-next').trigger('click');
    await flush();
    await s.filter({
      status: 'issued',
      invoice_type: 'F1',
      series_code: ' fact ',
      source_type: 'manual',
      issue_date_from: '2026-10-01',
      issue_date_to: '2026-10-14',
      total_amount_from: '12',
      total_amount_to: '100,5',
    });
    expect(s.params()).toEqual([
      {
        status: 'issued',
        invoice_type: 'F1',
        series_code: 'FACT',
        source_type: 'manual',
        issue_date_from: '2026-10-01',
        issue_date_to: '2026-10-14',
        total_amount_from: 1200,
        total_amount_to: 10050,
        sort: 'issued_at',
        dir: 'desc',
        limit: 50,
        offset: 0,
      },
    ]);
  });

  it('the funnel panel applies on «Apply» and counts the filtered columns', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.find('invoice-list-filters-toggle').trigger('click');
    await flush();
    const panel = s.find('invoice-list-filters-panel');
    const set = (name: string, event: string, value: string) =>
      panel.get(`[data-testid="invoice-list-filter-${name}"]`).element.dispatchEvent(new CustomEvent(event, { detail: { value } }));
    set('status', 'ionChange', 'paid');
    set('total_amount_to', 'ionInput', '50');
    set('series_code', 'ionInput', 'tick');
    await flush();
    expect(s.params(), 'the panel edits a draft: nothing is asked before «Apply»').toEqual([{ sort: 'issued_at', dir: 'desc', limit: 50, offset: 0 }]);
    await panel.get('[data-testid="invoice-list-filters-apply"]').trigger('click');
    await flush();
    expect(s.params()).toEqual([{ status: 'paid', series_code: 'TICK', total_amount_to: 5000, sort: 'issued_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.find('invoice-list-filters-count').text()).toBe('3');
  });

  it('an amount it cannot read, or a «to» day before its «from», is said under it and neither filters nor narrows', async () => {
    const s = await setup();
    await s.result('base.business.get', business());
    await s.show(EMPTY);
    expect(s.prop('filterErrors')).toEqual({});
    await s.filter({ total_amount_from: 'doce', issue_date_from: '2026-10-14', issue_date_to: '2026-10-01' });
    expect(s.prop('filterErrors')).toEqual({
      total_amount_from: 'This is not an amount. Type a figure, for example 12.50.',
      issue_date_to: 'The end date cannot be before the start date.',
    });
    expect(s.params()).toEqual([{ sort: 'issued_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No invoices yet.');
  });

  it('a filter the server refused (a 422 of the list) is said under it, and the rows stay', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.call.push(`event: error\ndata: ${JSON.stringify({ id: s.subId(OP), error: { code: 'invalid_field', message: 'Invalid', fields: { total_amount_to: 'Too big.' } } })}\n\n`);
    await flush();
    expect(s.prop('filterErrors')).toEqual({ total_amount_to: 'Too big.' });
    expect(s.prop('error')).toBeUndefined();
  });

  it('with no invoice at all says «No invoices yet.»', async () => {
    const s = await setup();
    await s.show(EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No invoices yet.');
  });
});

describe('InvoicesPage: opening and acting on a row', () => {
  it('a row (or «View») opens its invoice', async () => {
    const s = await setup();
    await s.show(PAGE);
    const push = vi.spyOn(s.router, 'push');
    await s.emit('rowClick', PAGE.rows[0]);
    expect(push).toHaveBeenLastCalledWith('/invoice/invoices/FACT-2026-000002');
    await s.emit('action', { actionId: 'view', row: PAGE.rows[1] });
    expect(push).toHaveBeenLastCalledWith('/invoice/invoices/TICKET-2026-000001');
  });

  it('offers «Mark as paid» and «Rectify» only where they apply', async () => {
    const s = await setup();
    await s.show(PAGE);
    const actions = s.prop<Array<{ id: string; hidden?: (row: InvoiceRowOut) => boolean }>>('actions');
    expect(actions.map((a) => a.id)).toEqual(['view', 'paid', 'rectify']);
    const shown = (id: string) => PAGE.rows.filter((r) => !actions.find((a) => a.id === id)!.hidden?.(r)).map((r) => r.number);
    expect(shown('paid')).toEqual(['FACT-2026-000002']);
    expect(shown('rectify')).toEqual(['FACT-2026-000002', 'TICKET-2026-000001']);
  });

  it('«Mark as paid» asks and marks it; a refusal is said in a toast, which leaves the table where it is', async () => {
    const s = await setup();
    await s.show(PAGE);
    mocks.confirm.mockResolvedValue(true);
    s.answer(409, { error: { code: 'invoice.cannot_mark_paid', message: 'This invoice cannot be marked as paid.' } });
    await s.emit('action', { actionId: 'paid', row: PAGE.rows[0] });
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/invoice/invoices/mark_paid', query: {}, body: { invoice_id: 'FACT-2026-000002' } }]);
    expect(toastError).toHaveBeenCalledWith('This invoice cannot be marked as paid.');
    expect(s.wrapper.find('[data-testid="invoice-action-error"]').exists()).toBe(false);
  });

  it('«Rectify» opens the window for that invoice', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.emit('action', { actionId: 'rectify', row: PAGE.rows[0] });
    const modal = s.wrapper.findComponent(RectifyModal);
    expect([modal.props('open'), modal.props('invoice')]).toEqual([true, PAGE.rows[0]]);
  });

  it('«+» opens the sheet of a new invoice', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.find('invoice-list-add').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/new');
  });
});

describe('InvoicesPage: who may do what', () => {
  it('a manager issues, pays and rectifies', async () => {
    const s = await setup({ session: MANAGER });
    await s.show(PAGE);
    expect(s.prop('addable')).toBe(true);
    expect(s.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['view', 'paid', 'rectify']);
  });

  it('an employee issues and pays but does not rectify', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(PAGE);
    expect(s.prop('addable')).toBe(true);
    expect(s.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['view', 'paid']);
    expect(s.wrapper.findComponent(RectifyModal).exists()).toBe(false);
  });

  it('whoever only looks gets no «+» and no actions but «View»', async () => {
    const s = await setup({ session: { ...EMPLOYEE, permissions: ['invoice.view_invoice'] } });
    await s.show(PAGE);
    expect(s.prop('addable')).toBe(false);
    expect(s.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['view']);
  });
});

describe('InvoicesPage: the states of the screen', () => {
  // INVOICE-F21: without an issuer the hub says ONCE that nothing can be invoiced — base's «Todavía no puedes facturar»
  // in the action center — never a notice of Invoicing's own on the screen saying the same.
  it('without an issuer, says once that nothing can be invoiced, with «Configurar» to the issuer, and the table stays', async () => {
    const s = await setup({ platformNotice: true, locale: 'es' });
    await answerIssuer(s, false, { locale: 'es' });
    await s.show(PAGE);
    expect(expectIssuerToSetUp(s).to).toBe('/invoice/issuer');
    expect(s.rows()).toHaveLength(3);
  });

  it('once the issuer is saved anywhere, says it no more', async () => {
    const s = await setup({ platformNotice: true, locale: 'es' });
    await answerIssuer(s, false, { locale: 'es' });
    await answerIssuer(s, true, { locale: 'es', rev: 2 });
    expectIssuerSaidNoMore(s);
  });

  it('to whoever may not change the issuer, says once that an administrator has to, with no «Configurar»', async () => {
    for (const session of [EMPLOYEE, MANAGER]) {
      const s = await setup({ platformNotice: true, locale: 'es', session });
      await answerIssuer(s, false, { locale: 'es', actionable: false });
      expectAnAdministratorToSetUpTheIssuer(s);
    }
  });

  it('on an error the table says so with Retry', async () => {
    const s = await setup();
    await s.fail(OP);
    expect(s.prop('error')).toBe('msg invoice.boom');
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.find('invoice-list-retry').trigger('click');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('when the app is not active says so instead of the table', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'app_inactive'));
    await flush();
    expect(s.find('invoice-list-inactive').text()).toContain('This app is not active in this business');
    expect(s.table().exists()).toBe(false);
  });

  it('while the stream reconnects keeps the rows and shows «Reconnecting…»', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.call.push(BYE);
    await flush();
    expect(s.find('invoice-list-reconnecting').text()).toBe('Reconnecting…');
    expect(s.rows()).toHaveLength(3);
  });
});

describe('InvoicesPage: a narrower list', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps the total and the status beside the number; the customer, the date and the type wait under the row', async () => {
    layOutTables(600);
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Number', 'Total', 'Status']);
    expect(Object.keys(await openRow(s.wrapper, PAGE.rows[0].id))).toEqual(['Customer', 'Date', 'Type']);
  });

  it('on a phone keeps the number and the total; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Number', 'Total']);
    expect(Object.keys(await openRow(s.wrapper, PAGE.rows[0].id))).toEqual(['Customer', 'Status', 'Date', 'Type']);
  });

  it.each([320, 375, 390])('on a %i px phone the number keeps the room of its whole code: «View», which touching the row does too, goes into «⋮»', async (windowPx) => {
    measureWords();
    // The content of each cell as wide as its text, as the browser lays it out.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return { left: 0, width: (this.textContent ?? '').trim().length * 8 } as DOMRect;
    });
    layOutPhone(windowPx);
    const s = await setup();
    await s.show(PAGE);
    await flush();
    const others = s.wrapper.findAll<HTMLTableColElement>('.data-table__table col').map((col) => parseFloat(col.element.style.width) || 0);
    const numberPx = windowPx - 34 - others.reduce((sum, px) => sum + px, 0);
    expect(numberPx).toBeGreaterThanOrEqual('TICKET-2026-000001'.length * 8);
    expect(offeredRowActions(s.wrapper, PAGE.rows[0].id)).toEqual(['view', 'paid', 'rectify']);
  });

  it('on a tablet, only the type waits under the row', async () => {
    layOutTables(786);
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Number', 'Customer', 'Total', 'Status', 'Date']);
  });
});

describe('InvoicesPage: the rest', () => {
  it('names each invoice by its number, also for its actions, and formats nothing by hand', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)[0]).toBe('Number');
    expect(s.wrapper.find(`[aria-label="View: ${PAGE.rows[0].number}"]`).exists()).toBe(true);
    expect(source).not.toMatch(/<ok[-]/);
    expect(source).not.toMatch(/Intl\.|toLocale|new Date\(/);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Facturación');
    await s.show(PAGE);
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Número', 'Cliente', 'Total', 'Estado', 'Fecha', 'Tipo']);
    expect(rowCells(s.wrapper, PAGE.rows[0].id).slice(2, 5).map(plain)).toEqual(['12,10 €', 'Emitida', '14/10/2026']);
    expect(s.prop('searchPlaceholder')).toBe('Buscar facturas…');
    expect(s.prop<Array<{ label: string }>>('filterFields').map((f) => f.label)).toEqual(['Serie', 'Origen']);
    await s.result('base.business.get', business());
    await s.filter({ total_amount_to: 'mil', issue_date_from: '2026-10-14', issue_date_to: '2026-10-01' });
    expect(s.prop('filterErrors')).toEqual({
      total_amount_to: 'Esto no es un importe. Escribe una cifra, por ejemplo 12,50.',
      issue_date_to: 'La fecha final no puede ser anterior a la inicial.',
    });
  });
});

describe('InvoicesPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('InvoicesPage: «Total» is read as every amount of the Hub', () => {
  itReadsAmountFiltersAsTheHub({
    ends: ['total_amount_from', 'total_amount_to'],
    params: ['total_amount_from', 'total_amount_to'],
    async open(money) {
      const s = await setup();
      await s.result('base.business.get', business({ currency: money.currency, currency_decimals: money.decimals }));
      await s.show(PAGE);
      return { filter: s.filter, query: () => s.params().at(-1) as Record<string, unknown>, says: () => s.prop('filterErrors') };
    },
  });
});

describe('InvoicesPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(() => setup({ session: MANAGER }), [['invoices', 'Invoices'], ['series', 'Series'], ['revenue', 'Income']]);
});
