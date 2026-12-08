// VeriFactu → Records (VERIFACTU-F16, F18; the old `erp-verifactu-records`): the live `verifactu.record.list` in a
// server-side DataTable — Invoice, Seq, Date, Type, F., Issuer, Total, Environment, Status —, the last sealed first,
// 50 a page, search «Search invoice or tax ID…» and the filters behind the table's funnel. A row opens its record; «Verify at
// the AEAT» opens the QR's link. Every state of the screen and the tabbar.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, listQueryOf, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { itReadsAmountFiltersAsTheHub } from '../../../../base/frontend/__tests__/amount-filter';
import { outOfTheApp } from '../../../../base/frontend/__tests__/app-download';
import { business, IN_YEN } from '../../../../base/frontend/__tests__/business';
import { insideTheInstalledApp } from '../__tests__/system-browser';
import {
  errorFrame,
  flush,
  itPaintsTheTabsItsSessionOpens,
  MANAGER,
  type MountOptions,
  mountVerifactu,
} from '../__tests__/mount-verifactu';
import { plain } from '../lib/format';
import type { RecordRowOut } from '../operations/records';
import RecordsPage from './RecordsPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone, layOutTables } from '../../../../frontend/testing/table-box';

const OP = 'verifactu.record.list';

/** The links clicked on the page while `act` runs: what a browser would open, read as they reach the document
 *  (stopped there, so the test's page navigates nowhere). */
async function clickedLinks(act: () => Promise<void>) {
  const links: { href: string; target: string; rel: string; leftAlone: boolean }[] = [];
  const watch = (event: Event) => {
    const link = (event.target as Element).closest('a');
    if (!link) return;
    links.push({ href: link.href, target: link.target, rel: link.rel, leftAlone: !event.defaultPrevented });
    event.preventDefault();
  };
  document.addEventListener('click', watch);
  try {
    await act();
  } finally {
    document.removeEventListener('click', watch);
  }
  return links;
}

const row = (number: string, over: Partial<RecordRowOut> = {}): RecordRowOut => ({
  id: number,
  sequence: 1,
  record_type: 'alta',
  invoice_id: `inv-${number}`,
  invoice_number: number,
  issue_date: '2026-10-14',
  invoice_type: 'F2',
  issuer_name: 'Peluquería Ana SL',
  issuer_nif: 'B12345674',
  total_amount: 1210,
  environment: 'testing',
  status: 'pending',
  correction: false,
  correction_status: 'not_applicable',
  corrected_by_id: null,
  qr_url: `https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?numserie=${number}`,
  created_at: '2026-10-14T10:00:00Z',
  ...over,
});

const PAGE = {
  rows: [
    row('TICKET-2026-000002', { sequence: 2, status: 'accepted' }),
    row('TICKET-2026-000001', { sequence: 3, record_type: 'anulacion', invoice_type: '', total_amount: null, status: 'rejected' }),
  ],
  total: 2,
  limit: 50,
  offset: 0,
};
const EMPTY = { rows: [], total: 0, limit: 50, offset: 0 };

async function setup(options: MountOptions = {}) {
  const m = await mountVerifactu(RecordsPage, options);
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="verifactu-records-row"]');
  async function emit(name: string, ...args: unknown[]) {
    table().vm.$emit(name, ...args);
    await flush();
  }
  return { ...m, table, prop, rows, emit, show: (page: unknown) => m.result(OP, page) };
}

afterEach(outOfTheApp);

describe('RecordsPage', () => {
  it('follows verifactu.record.list, the last sealed first, 50 from the first', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.prop('loading')).toBe(true);
    await s.show(PAGE);
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, testid: 'verifactu-records', pageSize: 50, total: 2, rowClickable: true });
    expect(s.prop('searchPlaceholder')).toBe('Search invoice or tax ID…');
  });

  it('sits under «VeriFactu» with the six tabs', async () => {
    const s = await setup();
    const page = s.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('VeriFactu records');
    expect((page.props('tabs') as Array<{ id: string }>).map((t) => t.id)).toEqual(['records', 'contingency', 'events', 'recovery', 'config', 'settings']);
  });

  it('paints Invoice, Seq, Date, Type, F., Issuer, Total, Environment and Status', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['invoice_number', 'Invoice'],
      ['sequence', 'Seq'],
      ['issue_date', 'Date'],
      ['record_type', 'Type'],
      ['invoice_type', 'F.'],
      ['issuer_name', 'Issuer'],
      ['total_amount', 'Total'],
      ['environment', 'Environment'],
      ['status', 'Status'],
    ]);
    const text = (id: string) => rowCells(s.wrapper, id).map(plain);
    expect(text('TICKET-2026-000002')).toEqual(['TICKET-2026-000002', '2', '10/14/2026', 'Registration', 'F2', 'Peluquería Ana SL', '€12.10', 'Testing (AEAT test)', 'Accepted']);
    expect(text('TICKET-2026-000001').slice(3)).toEqual(['Cancellation', '—', 'Peluquería Ana SL', '—', 'Testing (AEAT test)', 'Rejected']);
  });

  it('on a phone keeps the invoice and its status; as the box widens its date and its total come back', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Invoice', 'Status']);
    expect(Object.keys(await openRow(s.wrapper, 'TICKET-2026-000002'))).toEqual(['Seq', 'Date', 'Type', 'F.', 'Issuer', 'Total', 'Environment']);
    layOutTables(600);
    const wider = await setup();
    await wider.show(PAGE);
    expect(columnHeaders(wider.wrapper)).toEqual(['Invoice', 'Date', 'Total', 'Status']);
  });

  it('searches, sorts and filters on the server', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.emit('update:search', 'B12345674');
    await s.emit('sort-change', { sort: 'sequence', dir: 'asc' });
    await s.reopen();
    expect(s.params(OP)).toEqual([{ search: 'B12345674', sort: 'sequence', dir: 'asc', limit: 50, offset: 0 }]);
  });

  it('hands its table the records with the search, the filters and the order in use, for «Download» and «Analyze»', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.emit('update:filters', { status: 'rejected', issue_date_from: '2026-10-01' });
    await s.emit('update:search', ' B12345674 ');
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: OP,
      params: { status: 'rejected', issue_date_from: '2026-10-01', search: 'B12345674', sort: 'created_at', dir: 'desc' },
    });
  });

  it('a row opens its record; «Verify at the AEAT» opens the QR link in a new tab', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const s = await setup();
    await s.show(PAGE);
    const push = vi.spyOn(s.router, 'push');
    await s.emit('row-click', PAGE.rows[0]);
    expect(push).toHaveBeenCalledWith('/verifactu/records/TICKET-2026-000002');
    // A browser opens the QR's link itself: a link to it, for a new tab, clicked and left alone.
    const links = await clickedLinks(() => s.emit('action', { actionId: 'verify', row: PAGE.rows[0] }));
    expect(links).toEqual([{ href: PAGE.rows[0].qr_url, target: '_blank', rel: 'noopener', leftAlone: true }]);
    expect(open).not.toHaveBeenCalled();
    expect(document.querySelectorAll('a[target="_blank"]')).toHaveLength(0);
    open.mockRestore();
  });

  it('in the installed app, «Verify at the AEAT» opens the AEAT’s page in the system browser', async () => {
    const invoke = insideTheInstalledApp();
    const s = await setup();
    await s.show(PAGE);
    const links = await clickedLinks(() => s.emit('action', { actionId: 'verify', row: PAGE.rows[0] }));
    expect(links.map((link) => link.leftAlone)).toEqual([false]);
    expect(invoke).toHaveBeenCalledWith('open_external_url', { url: PAGE.rows[0].qr_url });
  });

  it('says there are no records yet, or no results with a search', async () => {
    const s = await setup();
    await s.show(EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No records yet. Every invoice you issue is sealed and listed here.');
    await s.emit('update:search', 'nope');
    await s.reopen();
    await s.show(EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('says why it could not load, in the table', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    expect(s.prop('error')).toBe('msg boom');
  });

  it('replaces the screen when the app is off here', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'app_inactive'));
    await flush();
    expect(s.find('verifactu-records-inactive').exists()).toBe(true);
    expect(s.find('verifactu-records').exists()).toBe(false);
  });
});

describe('RecordsPage: the filters behind the table funnel', () => {
  type Filter = { type: string; key?: string; keys?: string[]; amount?: boolean; label?: string; options?: Array<{ value: string; label: string }> };

  it('Date, Type, Total, Environment and Status filter on their columns, the invoice type after them', async () => {
    const s = await setup();
    await s.show(PAGE);
    const columns = s.prop<Array<{ key: string; label: string; filter?: Filter }>>('columns');
    expect(columns.filter((c) => c.filter).map((c) => [c.label, c.filter?.key ?? c.key, c.filter?.type, c.filter?.keys, c.filter?.amount])).toEqual([
      ['Date', 'issue_date', 'daterange', ['issue_date_from', 'issue_date_to'], undefined],
      ['Type', 'record_type', 'select', undefined, undefined],
      ['Total', 'total_amount', 'range', ['total_amount_from', 'total_amount_to'], true],
      ['Environment', 'environment', 'select', undefined, undefined],
      ['Status', 'status', 'select', undefined, undefined],
    ]);
    const options = (key: string) => columns.find((c) => c.key === key)?.filter?.options;
    expect(options('record_type')).toEqual([
      { value: 'alta', label: 'Registration' },
      { value: 'anulacion', label: 'Cancellation' },
    ]);
    expect(options('environment')?.map((o) => o.value)).toEqual(['testing', 'production']);
    expect(options('status')?.map((o) => o.value)).toEqual(['pending', 'sent', 'accepted', 'accepted_with_errors', 'rejected']);
    const fields = s.prop<Filter[]>('filterFields');
    expect(fields.map((f) => [f.key, f.label, f.type])).toEqual([
      ['invoice_type', 'Invoice type', 'select'],
      ['correction_status', 'Correction', 'select'],
    ]);
    expect(fields[0].options?.map((o) => [o.value, o.label])).toEqual(['F1', 'F2', 'F3', 'R1', 'R2', 'R3', 'R4', 'R5'].map((code) => [code, code]));
    expect(fields[1].options?.map((o) => [o.value, o.label])).toEqual([
      ['pending', 'Pending correction'],
      ['corrected', 'Corrected'],
    ]);
  });

  it('the funnel panel applies on «Apply»: every filter, the totals in cents, and counts them', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.find('verifactu-records-filters-toggle').trigger('click');
    await flush();
    const panel = s.find('verifactu-records-filters-panel');
    const set = (name: string, event: string, value: string) =>
      panel.get(`[data-testid="verifactu-records-filter-${name}"]`).element.dispatchEvent(new CustomEvent(event, { detail: { value } }));
    await pick(panel.get('[data-testid="verifactu-records-filter-issue_date_from"]').element, '2026-10-01');
    await pick(panel.get('[data-testid="verifactu-records-filter-issue_date_to"]').element, '2026-10-14');
    set('record_type', 'ionChange', 'alta');
    set('total_amount_from', 'ionInput', '12,50');
    set('total_amount_to', 'ionInput', '100');
    set('environment', 'ionChange', 'testing');
    set('status', 'ionChange', 'rejected');
    set('invoice_type', 'ionChange', 'F2');
    await flush();
    await s.reopen();
    expect(s.params(OP), 'the panel edits a draft: nothing is asked before «Apply»').toEqual([{ sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    await panel.get('[data-testid="verifactu-records-filters-apply"]').trigger('click');
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([
      {
        issue_date_from: '2026-10-01',
        issue_date_to: '2026-10-14',
        record_type: 'alta',
        total_amount_from: 1250,
        total_amount_to: 10000,
        environment: 'testing',
        status: 'rejected',
        invoice_type: 'F2',
        sort: 'created_at',
        dir: 'desc',
        limit: 50,
        offset: 0,
      },
    ]);
    expect(s.find('verifactu-records-filters-count').text()).toBe('6');
  });

  it('a total that is not an amount, or a day «until» before its «from», is said under it and does not filter', async () => {
    const s = await setup({ business: business() });
    await s.show(PAGE);
    expect(s.prop('filterErrors')).toEqual({});
    await s.emit('update:filters', { total_amount_from: '12x', issue_date_from: '2026-10-14', issue_date_to: '2026-10-01' });
    await s.reopen();
    expect(s.prop('filterErrors')).toEqual({
      total_amount_from: 'This is not an amount. Type a figure, for example 12.50.',
      issue_date_to: 'The end date cannot be before the start date.',
    });
    expect(s.params(OP)).toEqual([{ issue_date_from: '2026-10-14', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    const es = await setup({ locale: 'es', business: business() });
    await es.show(PAGE);
    await es.emit('update:filters', { total_amount_from: '12x', issue_date_from: '2026-10-14', issue_date_to: '2026-10-01' });
    expect(es.prop('filterErrors')).toEqual({
      total_amount_from: 'Esto no es un importe. Escribe una cifra, por ejemplo 12,50.',
      issue_date_to: 'La fecha final no puede ser anterior a la inicial.',
    });
  });

  itReadsAmountFiltersAsTheHub({
    ends: ['total_amount_from', 'total_amount_to'],
    params: ['total_amount_from', 'total_amount_to'],
    async open(money) {
      const s = await setup({ business: business({ currency: money.currency, currency_decimals: money.decimals }) });
      await s.show(PAGE);
      return {
        filter: (values) => s.emit('update:filters', values),
        query: () => s.params(OP).at(-1),
        says: () => s.prop('filterErrors'),
      };
    },
  });

  it('a total that is no amount of the business\'s money does not narrow the list: «12,5» in yen', async () => {
    const s = await setup({ business: business(IN_YEN) });
    await s.show(EMPTY);
    await s.emit('update:filters', { total_amount_from: '12,5' });
    await s.reopen();
    await s.show(EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No records yet. Every invoice you issue is sealed and listed here.');
  });

  it('a filter the server refuses (422) goes under its filter; the rows stay and no error replaces them', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.emit('update:filters', { total_amount_to: '99999999999' });
    await s.reopen();
    await s.show(PAGE);
    const refused = { code: 'invalid_payload', message: 'Some fields are not valid.', fields: { total_amount_to: 'Input should be a valid integer.' } };
    s.net.lastStream().push(`event: error\ndata: ${JSON.stringify({ id: s.subId(OP), error: refused })}\n\n`);
    await flush();
    expect(s.prop('filterErrors')).toEqual({ total_amount_to: 'Input should be a valid integer.' });
    expect(s.prop('error')).toBeUndefined();
    expect(s.rows()).toHaveLength(2);
  });
});

describe('RecordsPage: whether a rejection is already corrected (VERIFACTU-F24)', () => {
  const REJECTIONS = {
    rows: [
      row('TICKET-2026-000004', { sequence: 4, status: 'rejected', correction_status: 'pending' }),
      row('TICKET-2026-000003', { sequence: 3, status: 'rejected', correction_status: 'corrected', corrected_by_id: 'fix-3' }),
      row('TICKET-2026-000002', { sequence: 2, status: 'accepted_with_errors', correction_status: 'pending' }),
      row('TICKET-2026-000001', { sequence: 1, status: 'accepted' }),
    ],
    total: 4,
    limit: 50,
    offset: 0,
  };
  const marks = (s: Awaited<ReturnType<typeof setup>>) =>
    s.rows().map((r) => ({
      pending: r.find('[data-testid="verifactu-records-correction-pending"]').exists()
        ? plain(r.get('[data-testid="verifactu-records-correction-pending"]').text().trim())
        : null,
      corrected: r.find('[data-testid="verifactu-records-correction-corrected"]').exists()
        ? [
            plain(r.get('[data-testid="verifactu-records-correction-corrected"]').text().trim()),
            r.get('[data-testid="verifactu-records-correction-corrected"]').attributes('href'),
          ]
        : null,
    }));

  it('beside its status, a rejection still to correct says so and a corrected one links to its correction', async () => {
    const s = await setup();
    await s.show(REJECTIONS);
    expect(marks(s)).toEqual([
      { pending: 'Pending correction', corrected: null },
      { pending: null, corrected: ['Corrected', '/verifactu/records/fix-3'] },
      { pending: 'Pending correction', corrected: null },
      { pending: null, corrected: null },
    ]);
    const link = s.rows()[1].get('[data-testid="verifactu-records-correction-corrected"]');
    expect(link.attributes('aria-label')).toBe('Corrected: open the record that corrects it');
    const es = await setup({ locale: 'es' });
    await es.show(REJECTIONS);
    expect(marks(es).slice(0, 2)).toEqual([
      { pending: 'Pendiente de subsanar', corrected: null },
      { pending: null, corrected: ['Subsanado', '/verifactu/records/fix-3'] },
    ]);
    expect(es.rows()[1].get('[data-testid="verifactu-records-correction-corrected"]').attributes('aria-label')).toBe(
      'Subsanado: ver el registro que lo subsana',
    );
  });

  it('«Corrected» opens the record that corrects it, not the rejected one of its row (click or Enter)', async () => {
    const s = await setup();
    await s.show(REJECTIONS);
    const push = vi.spyOn(s.router, 'push');
    const link = () => s.rows()[1].get('[data-testid="verifactu-records-correction-corrected"]');
    await link().trigger('keydown', { key: 'Enter' });
    await flush();
    expect(push, 'Enter on the link is the link’s, not the row’s').not.toHaveBeenCalled();
    await link().trigger('click');
    await flush();
    expect(push.mock.calls).toEqual([['/verifactu/records/fix-3']]);
    expect(s.router.currentRoute.value.path).toBe('/verifactu/records/fix-3');
  });

  it('Space on «Corrected» opens the record that corrects it, not the rejected one of its row', async () => {
    const s = await setup();
    await s.show(REJECTIONS);
    const push = vi.spyOn(s.router, 'push');
    const link = s.rows()[1].get('[data-testid="verifactu-records-correction-corrected"]');
    // A real key press: it bubbles to the row (which opens on Enter and Space) unless the link keeps it.
    const space = new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true });
    link.element.dispatchEvent(space);
    await flush();
    expect(s.table().emitted('rowClick') ?? [], 'Space on the link is the link’s, not the row’s').toEqual([]);
    expect(push.mock.calls).toEqual([['/verifactu/records/fix-3']]);
    expect(s.router.currentRoute.value.path).toBe('/verifactu/records/fix-3');
    expect(space.defaultPrevented, 'Space opens the record; it does not scroll the page under it').toBe(true);
  });

  it('«Pending correction» in the funnel asks only the rejections still to correct', async () => {
    const s = await setup();
    await s.show(REJECTIONS);
    await s.find('verifactu-records-filters-toggle').trigger('click');
    await flush();
    const panel = s.find('verifactu-records-filters-panel');
    panel
      .get('[data-testid="verifactu-records-filter-correction_status"]')
      .element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'pending' } }));
    await flush();
    await panel.get('[data-testid="verifactu-records-filters-apply"]').trigger('click');
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ correction_status: 'pending', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.find('verifactu-records-filters-count').text()).toBe('1');
    // Nothing left to correct: the filtered list says «No results», not «No records yet».
    await s.show(EMPTY);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
    const es = await setup({ locale: 'es' });
    await es.show(REJECTIONS);
    const options = es.prop<Array<{ key: string; label: string; options?: Array<{ value: string; label: string }> }>>('filterFields')[1];
    expect([options.label, options.options?.map((o) => o.label)]).toEqual(['Subsanación', ['Pendientes de subsanar', 'Subsanados']]);
  });
});

describe('RecordsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('RecordsPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(
    () => setup({ session: MANAGER }),
    [['records', 'Records'], ['contingency', 'Contingency'], ['events', 'Events'], ['recovery', 'Recovery']],
  );
});
