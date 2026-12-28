// Tables → Tables (WORKBOOK «Pantallas · Mesas»; TABLE-F02, F04): the live `table.table.list` in natural
// order (2 before 10, from the server) — Number, Name, Zone, Capacity and Status —, «Search table…»,
// column filters (zone, capacity, status), list or cards, 50 a page. «+» opens «New table» (Number,
// Capacity, Zone); Edit and a row open «Edit table»; Delete (owner and admin) asks first.
import { ConfirmDialog, DataTable, EmptyState } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, MANAGER, type MountOptions, mountTable, page } from '../__tests__/mount-table';
import { occupied, tableRow, zoneRow } from '../__tests__/tables';
import TableFormModal from '../components/TableFormModal.vue';
import TablesPage from './TablesPage.vue';
import { itIsAWholeRange } from '../../../../base/frontend/__tests__/whole-filter';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'table.table.list';
const ROWS = [tableRow({ id: 't2', number: '2', name: 'Window' }), occupied({ id: 't10', number: '10', zone_name: 'Terrace', zone_id: 'z2' })];
const ZONES = [zoneRow(), zoneRow({ id: 'z2', name: 'Terrace' })];

async function setup(options: MountOptions = {}) {
  const m = await mountTable(TablesPage, { path: '/table/tables', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="table-tables-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id')!);
  const show = async (data: unknown) => {
    await m.result('table.zone.list', page(ZONES));
    await m.result(OP, data);
  };
  return { ...m, table, prop, rows, cells, list: () => m.params(OP), show };
}

describe('TablesPage', () => {
  it('follows the tables in natural order with Number, Name, Zone, Capacity and Status', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ sort: 'number', limit: 50, offset: 0 }]);
    await s.show(page(ROWS));
    expect(s.prop('searchPlaceholder')).toBe('Search table…');
    expect(s.prop<{ add: string }>('labels').add).toBe('New table');
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['number', 'Number'],
      ['name', 'Name'],
      ['zone_name', 'Zone'],
      ['capacity', 'Capacity'],
      ['status', 'Status'],
    ]);
    expect(s.cells(0)).toEqual(['Table 2', 'Window', 'Dining room', '4', 'Available']);
    expect(s.cells(1)).toEqual(['Table 10', '—', 'Terrace', '4', 'Occupied']);
  });

  it('searches, filters by zone, capacity and status, and sorts on the server; none says «No tables.»', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No tables.');
    // The filters wait behind the table's funnel, as in the old list: open on a phone they took the screen.
    const zone = s.prop<Array<{ key: string; filter?: { options?: Array<{ value: string; label: string }> } }>>('columns').find((c) => c.key === 'zone_name');
    expect(zone?.filter?.options).toEqual([
      { value: 'z1', label: 'Dining room' },
      { value: 'z2', label: 'Terrace' },
    ]);
    s.table().vm.$emit('sortChange', { sort: 'capacity', dir: 'desc' });
    s.table().vm.$emit('update:search', '1');
    s.table().vm.$emit('filtersChange', { zone_id: 'z2', status: 'occupied', capacity_from: '2', capacity_to: '6' });
    await flush();
    expect(s.list()).toEqual([
      { search: '1', sort: '-capacity', zone_id: 'z2', status: 'occupied', capacity_min: 2, capacity_max: 6, limit: 50, offset: 0 },
    ]);
  });

  it('«New table», Edit and a row open the table’s dialog', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const modal = () => s.wrapper.findComponent(TableFormModal);
    s.table().vm.$emit('add');
    await flush();
    expect([modal().props('open'), modal().props('table'), modal().props('zones')]).toEqual([true, null, ZONES]);
    modal().vm.$emit('update:open', false);
    s.table().vm.$emit('rowClick', ROWS[1]);
    await flush();
    expect([modal().props('open'), modal().props('table')]).toEqual([true, ROWS[1]]);
  });

  it('deletes after its confirmation', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.table().vm.$emit('action', { actionId: 'delete', row: ROWS[0] });
    await flush();
    const dialog = s.wrapper.findAllComponents(ConfirmDialog).find((d) => d.props('testid') === 'table-tables-delete');
    expect([dialog?.props('title'), dialog?.props('message'), dialog?.props('confirmLabel')]).toEqual([
      'Delete table 2?',
      'It leaves the plan and the lists; its history of checks stays.',
      'Delete table',
    ]);
    s.answer(200, { id: 't2' });
    dialog?.vm.$emit('confirm');
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/table/tables/delete', query: {}, body: { id: 't2' } }]);
  });

  it('a manager adds and edits but does not delete; a waiter only reads', async () => {
    const manager = await setup({ session: MANAGER });
    await manager.show(page(ROWS));
    expect(manager.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['edit']);
    const employee = await setup({ session: EMPLOYEE });
    await employee.show(page(ROWS));
    expect([employee.prop('addable'), employee.prop('rowClickable'), employee.prop<unknown[]>('actions')]).toEqual([false, false, []]);
  });

  it('says «Inactive» of a table out of the service view and finds it by that status', async () => {
    // Switched off, or in a zone switched off, it is not on the service plan: «Available» would promise a seat.
    const s = await setup();
    await s.show(page([...ROWS, tableRow({ id: 't3', number: '3', is_active: false, in_service: false, shown_status: 'inactive' })]));
    expect(s.cells(2)[4]).toBe('Inactive');
    const status = s.prop<Array<{ key: string; filter?: { options?: Array<{ value: string; label: string }> } }>>('columns').find((c) => c.key === 'status');
    expect(status?.filter?.options).toEqual([
      { value: 'available', label: 'Available' },
      { value: 'occupied', label: 'Occupied' },
      { value: 'reserved', label: 'Reserved' },
      { value: 'blocked', label: 'Blocked' },
      { value: 'inactive', label: 'Inactive' },
    ]);
    s.table().vm.$emit('filtersChange', { status: 'inactive' });
    await flush();
    expect(s.list().at(-1)).toEqual({ sort: 'number', status: 'inactive', limit: 50, offset: 0 });
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page([...ROWS, tableRow({ id: 't3', number: '3', is_active: false, in_service: false, shown_status: 'inactive' })]));
    expect([s.prop('searchPlaceholder'), s.prop<{ add: string }>('labels').add]).toEqual(['Buscar mesa…', 'Nueva mesa']);
    expect([s.cells(1)[4], s.cells(2)[4]]).toEqual(['Ocupada', 'Inactiva']);
  });
});

describe('TablesPage on a phone', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps the table, its status and its actions, and opens with the rest; a waiter, with no actions, sees capacity too', async () => {
    layOutPhone();
    const owner = await setup();
    await owner.show(page(ROWS));
    expect(columnHeaders(owner.wrapper)).toEqual(['Number', 'Status']);
    expect(Object.keys(await openRow(owner.wrapper, ROWS[0].id))).toEqual(['Name', 'Zone', 'Capacity']);
    const waiter = await setup({ session: EMPLOYEE });
    await waiter.show(page(ROWS));
    expect(columnHeaders(waiter.wrapper)).toEqual(['Number', 'Capacity', 'Status']);
  });
});

describe('TablesPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('a whole-number filter (Seats)', () => {
  it('an end typed with decimals («2,5») is said under its box and not asked for, never dropped unseen', async () => {
    const s = await setup();
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    s.table().vm.$emit('filtersChange', { capacity_from: '2.5', capacity_to: '6' });
    await settle();
    await settle();
    expect(s.prop<Record<string, string> | undefined>('filterErrors')).toEqual({ capacity_from: 'Enter a whole number.' });
    const asked = s.list().at(-1) as Record<string, unknown>;
    expect([asked['capacity_min'], asked['capacity_max']]).toEqual([undefined, 6]);
  });

  itIsAWholeRange(setup, 'capacity');
});
