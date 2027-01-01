// Online orders → Table QR codes (ONLINE_ORDER-F01, F02): every table in the floor plan's order, live, with its zone,
// the address its QR opens and when it was generated. «Print sheet» opens the window of the cards of the tables as the
// list stands, and «View QR» of a row the window of its own. «Regenerate QR» asks first, because the printed QR stops
// working at once; a table without a code gets its first one without asking, and «Generate the missing QR codes»
// gives one to every table still without.
import { EmptyState } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, offeredRowActions, openRow, pressRowAction } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TableCodeOut } from '../../../../frontend/generated/operation-types/online_order';
import { codeRow, flush, itFollowsTheListLive, type MountOptions, mountListPage, page, VIEWER } from '../__tests__/mount-online-order';
import QrCodesPage from './QrCodesPage.vue';
import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import { layOutPhone, layOutTables } from '../../../../frontend/testing/table-box';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (original) => (await import('../__tests__/confirm')).componentsConfirmingWith(original, mocks.confirm));

const OP = 'online_order.qr_code.list';
const REGENERATE = '/api/online_order/qr_codes/regenerate';
const FOUR = codeRow({ number: '4' });
const TEN = codeRow({ number: '10', zone_name: null, table: '10' });
const BARE = codeRow({ number: '12', code: null });

beforeEach(() => {
  mocks.confirm.mockReset();
});

async function setup(options: MountOptions = {}) {
  const m = await mountListPage<TableCodeOut>(QrCodesPage, { testid: 'online-order-qr', op: OP }, options);
  const printButton = () => m.find('online-order-qr-print');
  const printable = () => !(printButton().element as HTMLElement & { disabled: boolean }).disabled;
  /** The window of the cards: whether it is open, the source it names, the tables it asks for (none: every one), its
   *  title and whether it holds a sheet. */
  const shown = () => {
    const window = m.wrapper.findComponent(QrCardsWindow);
    const { open, source, params, title, sheet } = window.props();
    return { open, source, tableIds: (params as { table_ids?: string[] } | undefined)?.table_ids ?? null, title, sheet };
  };
  return { ...m, printButton, printable, shown };
}

describe('QrCodesPage: the list', () => {
  it('follows every table in the floor plan’s order with Table, Zone, Address and Generated', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ limit: 100, offset: 0 }]);
    expect(s.prop('loading')).toBe(true);
    await s.show([FOUR, TEN, BARE]);
    expect(s.prop('loading')).toBe(false);
    expect(s.prop<{ key: string; label: string }[]>('columns').map((c) => [c.key, c.label])).toEqual([
      ['number', 'Table'],
      ['zone_name', 'Zone'],
      ['url', 'Address'],
      ['issued_at', 'Generated'],
    ]);
    expect(s.cells(0).slice(0, 3)).toEqual(['Table 4', 'Terrace', FOUR.url]);
    expect(s.cells(0)[3]).toMatch(/2026/);
    expect(s.cells(1).slice(0, 2)).toEqual(['Table 10', 'No zone']);
    expect(s.cells(2).slice(0, 4)).toEqual(['Table 12', 'Terrace', 'No QR yet', 'No QR yet']);
    expect(s.wrapper.find('[aria-label="View QR: Table 4"]').exists()).toBe(true);
  });

  describe('a narrower list', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each([390, 375, 360])('on a phone %i px wide keeps the zone beside the table; the address leaves first', async (windowPx) => {
      layOutPhone(windowPx);
      const s = await setup();
      await s.show([FOUR, TEN, BARE]);
      expect(columnHeaders(s.wrapper)).toEqual(['Table', 'Zone']);
      expect(Object.keys(await openRow(s.wrapper, 't4'))).toEqual(['Address', 'Generated']);
    });

    it('on a tablet every column fits', async () => {
      layOutTables(786);
      const s = await setup();
      await s.show([FOUR, TEN, BARE]);
      expect(columnHeaders(s.wrapper)).toEqual(['Table', 'Zone', 'Address', 'Generated']);
    });
  });

  it('without tables says so and sends to Tables', async () => {
    const s = await setup();
    expect(await s.emptySays()).toEqual(['No tables yet', 'Add the tables of your room in Tables: each one gets its own QR.']);
    await s.find('online-order-qr-to-tables').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/table/tables');
    expect(s.printable()).toBe(false);
  });

  it('a zone filter that leaves no table says that none matches, not that there are no tables', async () => {
    const s = await setup();
    await s.show([FOUR]);
    s.table().vm.$emit('update:filters', { zone_name: 'Garden' });
    await flush();
    const empty = s.wrapper.findComponent(EmptyState);
    expect([empty.props('heading'), empty.props('message')]).toEqual(['No table matches the filter', undefined]);
    expect(s.find('online-order-qr-to-tables').exists()).toBe(false);
  });

  it('whoever may not add tables gets no way to Tables', async () => {
    const s = await setup({ session: VIEWER });
    await s.show([]);
    expect(s.find('online-order-qr-empty').exists()).toBe(true);
    expect(s.find('online-order-qr-to-tables').exists()).toBe(false);
  });

  itFollowsTheListLive(setup, { op: OP, testid: 'online-order-qr', rows: [FOUR], firstCell: 'Table 4' });
});

describe('QrCodesPage: the window of the cards', () => {
  it('«Print sheet» is a button of the bar with only its icon, off until the list has a QR', async () => {
    const s = await setup();
    expect([s.printButton().text(), s.printButton().attributes('aria-label'), s.printButton().attributes('title')]).toEqual([
      '',
      'Print sheet',
      'Print sheet',
    ]);
    expect(s.printable()).toBe(false);
    await s.show([BARE]);
    expect(s.printable()).toBe(false);
    await s.show([FOUR, BARE, TEN]);
    expect(s.printable()).toBe(true);
  });

  it('«Print sheet» opens the sheet of every table, with the whole list', async () => {
    const s = await setup();
    await s.show([FOUR, BARE, TEN]);
    expect(s.shown().open).toBe(false);
    await s.printButton().trigger('click');
    await flush();
    expect(s.shown()).toEqual({ open: true, source: 'online_order.qr_code.cards', tableIds: null, title: 'QR codes of the tables', sheet: true });
  });

  it('«Print sheet» opens the sheet of the tables as the list stands: selected, or of the zone filtered', async () => {
    const s = await setup();
    await s.show([FOUR, BARE, TEN]);
    s.table().vm.$emit('update:filters', { zone_name: 'Terrace' });
    await s.printButton().trigger('click');
    await flush();
    expect([s.shown().tableIds, s.shown().sheet]).toEqual([['t4'], false]);
    s.table().vm.$emit('update:selected', ['t10', 't4']);
    await s.printButton().trigger('click');
    await flush();
    expect([s.shown().tableIds, s.shown().sheet]).toEqual([['t4', 't10'], true]);
  });

  it('«Print sheet» stays off until every window of a long list has come', async () => {
    const s = await setup();
    await s.result(OP, page([FOUR], 150, 100, 0));
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([
      { limit: 100, offset: 0 },
      { limit: 100, offset: 100 },
    ]);
    await s.result(OP, page([FOUR], 150, 100, 0), { offset: 0 });
    expect(s.printable()).toBe(false);
    await s.result(OP, page([TEN], 150, 100, 100), { offset: 100 });
    expect(s.printable()).toBe(true);
  });

  it('«View QR» of a row opens the window of only that table, named after it', async () => {
    const s = await setup();
    await s.show([FOUR, TEN]);
    await pressRowAction(s.wrapper, 't10', 'view');
    await flush();
    expect(s.shown()).toEqual({ open: true, source: 'online_order.qr_code.cards', tableIds: ['t10'], title: 'QR of table 10', sheet: false });
  });

  // The window is still on view while it leaves: the card must not turn into a sheet under the person's eyes.
  it('the window closes as it was: the same table, name and width', async () => {
    const s = await setup();
    await s.show([FOUR, TEN]);
    await pressRowAction(s.wrapper, 't10', 'view');
    await flush();
    const open = s.shown();
    s.wrapper.findComponent(QrCardsWindow).vm.$emit('update:open', false);
    await flush();
    expect(s.shown()).toEqual({ ...open, open: false });
  });

  it('says which tables are not on the sheet', async () => {
    const s = await setup();
    await s.show([FOUR, BARE]);
    expect(s.find('online-order-qr-missing').text()).toContain('1 table has no QR yet, so it is not on the sheet.');
    await s.show([FOUR]);
    expect(s.find('online-order-qr-missing').exists()).toBe(false);
  });
});

describe('QrCodesPage: generating and regenerating', () => {
  it('offers View and Regenerate on a table with a QR, and Generate on one without', async () => {
    const s = await setup();
    await s.show([FOUR, BARE]);
    expect(offeredRowActions(s.wrapper, 't4')).toEqual(['view', 'regenerate']);
    expect(offeredRowActions(s.wrapper, 't12')).toEqual(['generate']);
  });

  it('«Regenerate QR» asks first and, confirmed, gives the table a new code', async () => {
    mocks.confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([FOUR]);
    s.answer(200, { ...FOUR, code: 'new' });
    await pressRowAction(s.wrapper, 't4', 'regenerate');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: 'Regenerate the QR of table 4 (Terrace)?',
      message: 'The QR printed for this table stops working at once. Print the new one and swap it on the table.',
      confirmLabel: 'Regenerate QR',
      tone: 'danger',
    });
    expect(s.sent()).toEqual([{ method: 'POST', path: REGENERATE, query: {}, body: { id: 't4' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Table 4 (Terrace) has a new QR. Print it and swap the old one.');
  });

  it('a regeneration not confirmed changes nothing', async () => {
    mocks.confirm.mockResolvedValue(false);
    const s = await setup();
    await s.show([FOUR]);
    await pressRowAction(s.wrapper, 't4', 'regenerate');
    await flush();
    expect(s.sent()).toEqual([]);
  });

  it('«Generate QR» gives a table its first code without asking', async () => {
    const s = await setup();
    await s.show([BARE]);
    s.answer(200, { ...BARE, code: 'first' });
    await pressRowAction(s.wrapper, 't12', 'generate');
    await flush();
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(s.sent()).toEqual([{ method: 'POST', path: REGENERATE, query: {}, body: { id: 't12' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Table 12 (Terrace) has its QR.');
  });

  it('a refused regeneration says why', async () => {
    mocks.confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([FOUR]);
    s.answer(404, { error: { code: 'table.not_found', message: 'That table does not exist in this business.' } });
    await pressRowAction(s.wrapper, 't4', 'regenerate');
    await flush();
    expect(toastError).toHaveBeenCalledWith('That table does not exist in this business.');
  });

  it('«Generate the missing QR codes» gives one to each table without, in order', async () => {
    const s = await setup();
    await s.show([BARE, FOUR, codeRow({ number: '14', code: null })]);
    s.answer(200, BARE);
    await s.find('online-order-qr-generate-missing').trigger('click');
    await flush();
    expect(s.sent().map((call) => call.body)).toEqual([{ id: 't12' }, { id: 't14' }]);
    expect(toastSuccess).toHaveBeenCalledWith('2 tables have their QR.');
  });

  it('stops at the first table that cannot get its code, and says why', async () => {
    const s = await setup();
    await s.show([BARE, codeRow({ number: '14', code: null })]);
    s.answer(404, { error: { code: 'table.not_found', message: 'That table does not exist in this business.' } });
    await s.find('online-order-qr-generate-missing').trigger('click');
    await flush();
    expect(s.sent()).toHaveLength(1);
    expect(toastError).toHaveBeenCalledWith('That table does not exist in this business.');
  });

  it('whoever may only see the codes views them, and neither generates nor regenerates', async () => {
    const s = await setup({ session: VIEWER });
    await s.show([FOUR, BARE]);
    expect(offeredRowActions(s.wrapper, 't4')).toEqual(['view']);
    expect(offeredRowActions(s.wrapper, 't12')).toEqual([]);
    expect(s.find('online-order-qr-generate-missing').exists()).toBe(false);
  });
});

describe('QrCodesPage in Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([FOUR, BARE]);
    expect(s.printButton().attributes('aria-label')).toBe('Imprimir hoja');
    await pressRowAction(s.wrapper, 't4', 'view');
    await flush();
    expect(s.shown().title).toBe('QR de la mesa 4');
    expect(s.cells(1)[2]).toBe('Sin QR todavía');
    expect(s.find('online-order-qr-missing').text()).toContain('1 mesa aún no tiene QR, así que no sale en la hoja.');
  });
});
