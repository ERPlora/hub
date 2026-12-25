// Inventory → Movements (WORKBOOK «Movimientos», INVENTORY-F16): the stock ledger, read only, live
// (`inventory.movement.list`): Date, Name, SKU, Type, Quantity with its sign, Balance, Reason and
// Reference; most recent first, 50 a page; search by product, SKU or reference; the table's filters by
// Type and by Reference; sort by Date, Type, Quantity or Balance. An empty ledger says where movements come
// from; a search that finds nothing says how a sale is found. A new movement (a reception, a count, a
// sale) arrives through the stream.
import type { DataTableColumn, DataTableSelectFilter } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { business, EMPLOYEE, errorFrame, flush, type MountOptions, mountInventory, page, subId, tableOf } from '../__tests__/mount-inventory';
import { formatShortDateTime } from '../lib/format';
import MovementsPage from './MovementsPage.vue';
import source from './MovementsPage.vue?raw';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const movement = (id: string, type: string, qty: string, after: string, overrides: Record<string, unknown> = {}) => ({
  id,
  product_id: 'p1',
  product_name: 'Coffee',
  sku: 'CAF-1',
  movement_type: type,
  qty,
  stock_after: after,
  reason: '',
  reference: '',
  reference_label: '',
  unit_cost: null,
  actor: 'u1',
  created_at: '2026-10-13T10:00:00Z',
  ...overrides,
});

/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */

const LEDGER = page([
  movement('m2', 'count', '-1.500', '8.500', { reason: 'Broken bottle' }),
  movement('m1', 'reception', '10.000', '10.000', { reference: 'ALB-2026-0001', reference_label: 'ALB-2026-0001' }),
]);

async function setup(options: MountOptions = {}) {
  const m = await mountInventory(MovementsPage, { path: '/inventory/movements', ...options });
  const call = await m.live();
  const { testid, table, prop } = tableOf(m);
  const rows = () => m.wrapper.findAll('[data-testid="inventory-movements-row"]');
  async function onNewStream(data: unknown) {
    await m.clock.advance(150);
    await m.result(m.net.lastStream(), 'inventory.movement.list', data);
  }
  /** The table's funnel applies its filters (`v-model:filters`): what the panel's «Apply» emits. */
  async function filter(values: Record<string, string>) {
    table().vm.$emit('update:filters', values);
    await flush();
  }
  /** The filter of the column `key`. */
  const filterOf = (key: string) => prop<DataTableColumn[]>('columns').find((column) => column.key === key)?.filter;
  return { ...m, call, testid, table, prop, rows, onNewStream, filter, filterOf, show: (data: unknown, rev?: number) => m.result(call, 'inventory.movement.list', data, rev) };
}

describe('MovementsPage', () => {
  it('is the inventory page on its Movements tab, following the ledger most recent first, 50 a page', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Inventory');
    expect(s.params('inventory.movement.list')).toEqual([{ sort: '-created_at', limit: 50, offset: 0 }]);
    expect(s.testid('inventory-movements-loading').exists()).toBe(true);
    await s.show(LEDGER);
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, pageSize: 50, sort: 'created_at', sortDir: 'desc', total: 2 });
  });

  it('paints Date, Name, SKU, Type, Quantity with its sign, Balance, Reason and Reference', async () => {
    const s = await setup();
    await s.show(LEDGER);
    expect(s.prop<Array<{ key: string; label: string; sortable?: boolean }>>('columns').map((c) => [c.key, c.label, !!c.sortable])).toEqual([
      ['created_at', 'Date', true],
      ['product_name', 'Name', false],
      ['sku', 'SKU', false],
      ['movement_type', 'Type', true],
      ['qty', 'Quantity', true],
      ['stock_after', 'Balance', true],
      ['reason', 'Reason', false],
      ['reference_label', 'Reference', false],
    ]);
    const cells = (row: number) => s.rows()[row].text();
    // The short date with its time: a tablet column keeps the time of day.
    expect(cells(0)).toContain(formatShortDateTime('2026-10-13T10:00:00Z', 'en', 'Europe/Madrid'));
    expect(cells(0)).toMatch(/Coffee.*CAF-1.*Count.*-1\.5.*8\.5.*Broken bottle/);
    expect(cells(1)).toMatch(/Reception.*\+10.*10.*ALB-2026-0001/);
  });

  it.each([
    ['Europe/Madrid', '25/12/26, 6:25'],
    ['America/Los_Angeles', '24/12/26, 21:25'],
  ])('dates a movement on the clock of a business in %s, whatever the device’s', async (timezone, said) => {
    const s = await setup({ locale: 'es', business: business({ timezone }) });
    await s.show(page([movement('m1', 'sale', '-1.000', '9.000', { created_at: '2026-12-25T05:25:00Z' })]));
    expect(s.rows()[0].text()).toContain(said);
  });

  describe('on a phone', () => {
    afterEach(() => vi.restoreAllMocks());

    it('keeps the date, the product and the quantity; the rest waits under the row', async () => {
      layOutPhone();
      const s = await setup();
      await s.show(LEDGER);
      expect(columnHeaders(s.wrapper)).toEqual(['Date', 'Name', 'Quantity']);
      expect(await openRow(s.wrapper, 'm2')).toEqual({ SKU: 'CAF-1', Type: 'Count', Balance: '8.5', Reason: 'Broken bottle', Reference: '' });
    });
  });

  it('INVENTORY-F16: a sale reads as the number on its ticket, never as its id', async () => {
    const s = await setup();
    const id = '0199a6c0-0000-7000-8000-00000000abcd';
    await s.show(page([movement('m3', 'sale', '-2.000', '8.000', { reference: id, reference_label: 'TICKET-2026-000007' })]));
    expect(s.rows()[0].text()).toContain('TICKET-2026-000007');
    expect(s.rows()[0].text()).not.toContain(id);
  });

  it('names every type in words', async () => {
    const s = await setup();
    const types = ['initial', 'reception', 'sale', 'void', 'count', 'write_off', 'refund'];
    await s.show(page(types.map((type, i) => movement(`m${i}`, type, '1.000', '1.000'))));
    expect(s.wrapper.findAll('[data-testid="inventory-movement-type"]').map((c) => c.text())).toEqual([
      'Initial',
      'Reception',
      'Sale',
      'Void',
      'Count',
      'Write-off',
      'Refund',
    ]);
  });

  it('INVENTORY-F15: in Spanish a write-off reads «Baja», the word of its window, never «Descuento» (a price cut)', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page([movement('m1', 'write_off', '-2.000', '94.000', { reason: 'Rotura' })]));
    expect(s.testid('inventory-movement-type').text()).toBe('Baja');
    const options = (s.filterOf('movement_type') as DataTableSelectFilter).options ?? [];
    expect(options.find((option) => option.value === 'write_off')?.label).toBe('Baja');
  });

  it('searches on the server, from the first page', async () => {
    const s = await setup();
    await s.show(page(LEDGER.rows, 120));
    await s.testid('inventory-movements-page-next').trigger('click');
    await flush();
    const bar = s.testid('inventory-movements-search').element as HTMLElement & { value?: string };
    bar.value = ' 20261004-0002 ';
    bar.dispatchEvent(new CustomEvent('ionInput', { detail: { value: ' 20261004-0002 ' } }));
    await flush();
    expect(s.params('inventory.movement.list')).toEqual([{ search: '20261004-0002', sort: '-created_at', limit: 50, offset: 0 }]);
  });

  it('filters by type and by reference with the table’s filters, from the first page', async () => {
    const s = await setup();
    await s.show(page(LEDGER.rows, 120));
    const type = s.filterOf('movement_type') as DataTableSelectFilter;
    expect(type.type).toBe('select');
    expect((type.options ?? []).map((option) => option.label)).toEqual(['Initial', 'Reception', 'Sale', 'Void', 'Count', 'Write-off', 'Refund']);
    expect(s.filterOf('reference_label')).toEqual({ type: 'text', key: 'reference', maxlength: 200 });
    await s.testid('inventory-movements-page-next').trigger('click');
    await flush();
    await s.filter({ movement_type: 'count' });
    expect(s.params('inventory.movement.list')).toEqual([{ movement_type: 'count', sort: '-created_at', limit: 50, offset: 0 }]);
    await s.filter({ movement_type: 'count', reference: ' ALB ' });
    expect(s.params('inventory.movement.list')).toEqual([{ movement_type: 'count', reference: 'ALB', sort: '-created_at', limit: 50, offset: 0 }]);
    await s.filter({ reference: 'ALB' });
    expect(s.params('inventory.movement.list')).toEqual([{ reference: 'ALB', sort: '-created_at', limit: 50, offset: 0 }]);
  });

  it('sorts on the server by the column picked', async () => {
    const s = await setup();
    await s.show(LEDGER);
    s.table().vm.$emit('sortChange', { sort: 'qty', dir: 'asc' });
    await flush();
    expect(s.params('inventory.movement.list')).toEqual([{ sort: 'qty', limit: 50, offset: 0 }]);
  });

  it('an empty ledger says where movements come from; an empty search says how a sale is found', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.prop('emptyMessage')).toBe(
      'No movements yet. They appear when you use Receive stock or Count stock on a product in Products, and with every sale.',
    );
    await s.filter({ movement_type: 'sale' });
    await s.onNewStream(page([]));
    expect(s.prop('emptyMessage')).toBe(
      'No movement matches the search or the filters. A sale is found by the number of its receipt, invoice or sale.',
    );
  });

  it('a new movement arrives through the stream (a reception elsewhere)', async () => {
    const s = await setup();
    await s.show(LEDGER);
    await s.show(page([movement('m3', 'reception', '5.000', '13.500'), ...LEDGER.rows]), 2);
    expect(s.rows()).toHaveLength(3);
  });

  it('a failed load says so with Retry', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, 'inventory.movement.list'), 'inventory.boom'));
    await flush();
    expect(s.prop('error')).toBe('msg inventory.boom');
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.testid('inventory-movements-retry').trigger('click');
    expect(reconnect).toHaveBeenCalled();
  });

  it('when the app is not active says so instead of the table', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, 'inventory.movement.list'), 'app_inactive'));
    await flush();
    expect(s.testid('inventory-movements-inactive').exists()).toBe(true);
    expect(s.table().exists()).toBe(false);
  });

  it('is read only for everyone: no create, no row actions; an employee reads it too', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(LEDGER);
    expect(s.prop('addable')).toBe(false);
    expect(s.prop('actions')).toEqual([]);
    expect(s.rows()).toHaveLength(2);
  });

  it('formats nothing by hand and has no OutfitKit tag', () => {
    expect(source).not.toMatch(/Intl\.|toLocale|new Date\(/);
    expect(source).not.toMatch(/<ok[-]/);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(LEDGER);
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual([
      'Fecha',
      'Nombre',
      'SKU',
      'Tipo',
      'Cantidad',
      'Saldo',
      'Motivo',
      'Referencia',
    ]);
    expect(s.rows()[0].text()).toMatch(/Recuento.*-1,5.*8,5/);
  });
});

describe('MovementsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});
