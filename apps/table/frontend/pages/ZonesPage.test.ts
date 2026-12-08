// Tables → Zones (WORKBOOK «Pantallas · Zonas»; TABLE-F01, F06): the live `table.zone.list` by Order —
// Name (with its colour), Tables, Free («free / total»), Order and Status (Active, Inactive) —, «Search
// zone…», column filters, list or cards, 50 a page. «+» (whoever may add) and Edit open the zone's dialog;
// Delete (owner and admin) asks first and is off for a zone with tables.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { columnHeaders, listQueryOf, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, MANAGER, type MountOptions, mountTable, page } from '../__tests__/mount-table';
import { zoneRow } from '../__tests__/tables';
import ZoneDeleteDialog from '../components/ZoneDeleteDialog.vue';
import ZoneFormModal from '../components/ZoneFormModal.vue';
import ZonesPage from './ZonesPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'table.zone.list';
const ROWS = [
  zoneRow({ id: 'z1', name: 'Terrace', color: 'success', sort_order: 0, table_count: 6, available_count: 4 }),
  zoneRow({ id: 'z2', name: 'Bar', sort_order: 1, is_active: false }),
];

async function setup(options: MountOptions = {}) {
  const m = await mountTable(ZonesPage, { path: '/table/zones', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="table-zones-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id')!);
  return { ...m, table, prop, rows, cells, list: () => m.params(OP), show: (data: unknown) => m.result(OP, data) };
}

describe('ZonesPage', () => {
  it('follows the zones by their order with Name, Tables, Free, Order and Status', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ sort: 'sort_order', limit: 50, offset: 0 }]);
    await s.show(page(ROWS));
    expect(s.prop('searchPlaceholder')).toBe('Search zone…');
    expect(s.prop<{ add: string }>('labels').add).toBe('New zone');
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['name', 'Name'],
      ['table_count', 'Tables'],
      ['available_count', 'Free'],
      ['sort_order', 'Order'],
      ['is_active', 'Status'],
      ['color', 'Colour'],
    ]);
    expect(s.cells(0)).toEqual(['Terrace', '6', '4 / 6', '0', 'Active']);
    expect(s.cells(1)).toEqual(['Bar', '0', '0 / 0', '1', 'Inactive']);
  });

  it('searches, filters and sorts on the server; none at all says how to start', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No zones. Tap “+” to create the first one (Dining room, Terrace, Bar…).');
    // The filters wait behind the table's funnel, as in the old list: open on a phone they took the screen.
    s.table().vm.$emit('sortChange', { sort: 'name', dir: 'desc' });
    s.table().vm.$emit('update:search', 'ter');
    s.table().vm.$emit('filtersChange', { is_active: 'false', color: 'success' });
    await flush();
    expect(s.list()).toEqual([{ search: 'ter', sort: '-name', is_active: false, color: 'success', limit: 50, offset: 0 }]);
  });

  it('«New zone» and Edit open the zone’s dialog; Delete asks first', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const modal = () => s.wrapper.findComponent(ZoneFormModal);
    s.table().vm.$emit('add');
    await flush();
    expect([modal().props('open'), modal().props('zone')]).toEqual([true, null]);
    modal().vm.$emit('update:open', false);
    s.table().vm.$emit('action', { actionId: 'edit', row: ROWS[1] });
    await flush();
    expect([modal().props('open'), modal().props('zone'), modal().props('variant')]).toEqual([true, ROWS[1], 'full']);
    s.table().vm.$emit('action', { actionId: 'delete', row: ROWS[0] });
    await flush();
    const dialog = s.wrapper.findAllComponents(ZoneDeleteDialog).find((d) => d.props('testid') === 'table-zones-delete');
    expect([dialog?.props('open'), dialog?.props('zone')]).toEqual([true, ROWS[0]]);
  });

  it('a manager adds and edits but does not delete; an employee only reads', async () => {
    const manager = await setup({ session: MANAGER });
    await manager.show(page(ROWS));
    expect(manager.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['edit']);
    const employee = await setup({ session: EMPLOYEE });
    await employee.show(page(ROWS));
    expect([employee.prop('addable'), employee.prop('rowClickable'), employee.prop<unknown[]>('actions')]).toEqual([false, false, []]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect([s.prop('searchPlaceholder'), s.prop<{ add: string }>('labels').add]).toEqual(['Buscar zona…', 'Nueva zona']);
    expect(s.cells(0)).toEqual(['Terrace', '6', '4 / 6', '0', 'Activa']);
  });
});

describe('ZonesPage on a phone', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('whoever only reads the zones sees how many tables are free and whether each is active', async () => {
    layOutPhone();
    const s = await setup({ session: EMPLOYEE });
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Free', 'Status']);
  });
});

describe('ZonesPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('ZonesPage: the query of the list', () => {
  it('hands its table the zones with the search, the filters and the order it has set, never its page, for «Download» and «Analyze»', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.table().vm.$emit('sortChange', { sort: 'name', dir: 'desc' });
    s.table().vm.$emit('update:search', 'ter');
    s.table().vm.$emit('filtersChange', { is_active: 'false', color: 'success' });
    await flush();
    expect(listQueryOf(s.wrapper)).toEqual({ operation: OP, params: { search: 'ter', sort: '-name', is_active: false, color: 'success' } });
  });
});
