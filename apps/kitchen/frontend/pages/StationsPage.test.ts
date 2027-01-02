// Kitchen → Stations (WORKBOOK «Pantallas · Estaciones»; KITCHEN-F01 to F04): a single table of the stations —
// Station (with its colour), Destination, Printer, In progress, Active and Receives —, «Search station…», «Add
// station», Edit (also a tap on the row; the window chooses what the station receives) and Delete (asks first; a
// refusal shows in the dialog). The actions only for whoever runs the stations.
import { ConfirmDialog, DataTable } from '@erplora/ui/components';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { station } from '../__tests__/kitchen';
import { EMPLOYEE, type MountOptions, mountKitchen, page, settle } from '../__tests__/mount-kitchen';
import StationFormModal from '../components/StationFormModal.vue';
import type { StationOut } from '../../../../frontend/generated/operation-types/kitchen';
import StationsPage from './StationsPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { rowButtonNames } from '../../../../base/frontend/__tests__/mount-base';
import { layOutPhone } from '../../../../frontend/testing/table-box';

/** A prop of a mounted component, whatever its type (a generic component's props read as `never`). */
const prop = (wrapper: { props: () => unknown }, name: string): unknown => (wrapper.props() as Record<string, unknown>)[name];

/** What a station's window reads as it opens: the printers and the catalogue it chooses from. */
const WINDOW_READS: Record<string, [number, unknown]> = {
  '/api/kitchen/stations/printers': [200, { names: [] }],
  '/api/kitchen/routing/catalog': [200, { categories: [], products: [] }],
};
const GRILL = station('st-grill', { name: 'Grill', in_progress: 3, routes: 3, category_names: ['Fish', 'Burgers'], product_count: 1 });
const BAR = station('st-bar', { name: 'Bar', destination: 'printer', printer_usage: 'bar', printer_name: 'Bar printer', is_active: false });

async function setup(options: MountOptions = {}) {
  const m = await mountKitchen(StationsPage, { path: '/kitchen/stations', answers: WINDOW_READS, ...options });
  await m.live();
  const tables = () => m.wrapper.findAllComponents(DataTable as unknown as Component);
  const stations = () => tables().find((t) => prop(t, 'testid') === 'kitchen-stations')!;
  const show = async (rows: StationOut[]) => {
    await m.result('kitchen.station.list', page(rows), { sort: 'sort_order' });
  };
  const act = async (table: ReturnType<typeof stations>, actionId: string, row: unknown) => {
    table.vm.$emit('action', { actionId, row });
    await settle();
  };
  return { ...m, tables, stations, show, act };
}

describe('StationsPage', () => {
  it('is a single table, and each row action tells a screen reader which station it is for', async () => {
    const s = await setup();
    await s.show([GRILL, BAR]);
    expect(s.tables()).toHaveLength(1);
    expect(['st-grill', 'st-bar'].map((id) => rowButtonNames(s.wrapper.element, `kitchen-stations-row-${id}`))).toEqual([
      { edit: 'Edit: Grill' },
      { edit: 'Edit: Bar' },
    ]);
  });

  describe('on a phone', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('a station keeps its name, how many are in progress and its actions, and opens with the rest', async () => {
      layOutPhone();
      const s = await setup();
      await s.show([GRILL]);
      expect(columnHeaders(s.stations())).toEqual(['Station', 'In progress']);
      expect(Object.keys(await openRow(s.stations(), 'st-grill'))).toEqual(['Receives', 'Destination', 'Printer', 'Active']);
    });

    it('whoever only reads the stations sees how many are in progress and whether each is active', async () => {
      layOutPhone();
      const s = await setup({ session: EMPLOYEE });
      await s.show([GRILL]);
      expect(columnHeaders(s.stations())).toEqual(['Station', 'In progress', 'Active']);
      expect(Object.keys(await openRow(s.stations(), 'st-grill'))).toEqual(['Receives', 'Destination', 'Printer']);
    });
  });

  it('lists the stations with what each receives beside its name, the first column to hide and none to sort by', async () => {
    const s = await setup();
    await s.show([GRILL, BAR]);
    const columns = prop(s.stations(), 'columns') as Array<{ key: string; label: string; priority?: number; sortable?: boolean }>;
    expect(columns.map((c) => c.label)).toEqual(['Station', 'Receives', 'Destination', 'Printer', 'In progress', 'Active']);
    const receives = columns[1];
    expect(receives.sortable).toBeFalsy();
    const others = columns.filter((c) => c !== receives).map((c) => c.priority ?? 0);
    expect(receives.priority).toBeGreaterThan(Math.max(...others));
    const text = s.wrapper.text();
    for (const words of ['Grill', 'Screen and paper', 'Kitchen', 'Bar printer', 'Paper only', 'Yes', 'No', 'Fish, Burgers, and 1 product', '—']) {
      expect(text, words).toContain(words);
    }
    expect(prop(s.stations(), 'searchPlaceholder')).toBe('Search station…');
  });

  it('says what a station receives by its categories and how many products, in the person\'s language', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([station('st-1', { category_names: ['Pescados', 'Hamburguesas'], product_count: 1 }), station('st-2', { name: 'Fríos', product_count: 2 })]);
    expect(s.wrapper.text()).toContain('Pescados, Hamburguesas y 1 producto');
    expect(s.wrapper.text()).toContain('2 productos');
  });

  it('adds and edits from the stations', async () => {
    const s = await setup();
    await s.show([GRILL]);
    s.stations().vm.$emit('primaryAction');
    await settle();
    expect(s.wrapper.findComponent(StationFormModal).props()).toMatchObject({ open: true, station: null });
    s.stations().vm.$emit('rowClick', GRILL);
    await settle();
    expect(prop(s.wrapper.findComponent(StationFormModal), 'station')).toEqual(GRILL);
  });

  it('deletes a station after asking, and shows a refusal in the dialog', async () => {
    const s = await setup();
    await s.show([GRILL]);
    await s.act(s.stations(), 'delete', GRILL);
    const dialog = s.wrapper.findAllComponents(ConfirmDialog).find((d) => prop(d, 'testid') === 'kitchen-stations-delete')!;
    expect(prop(dialog, 'title')).toBe('Delete “Grill”?');
    expect(prop(dialog, 'message')).toBe(
      'The station leaves the list and stops receiving tickets. Tickets already sent keep it in their history.',
    );
    s.answer(409, { error: { code: 'kitchen.station_in_use', message: 'This station cannot be deleted.' } });
    dialog.vm.$emit('confirm');
    await settle();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/kitchen/stations/delete', { station_id: 'st-grill' }]]);
    expect(prop(dialog, 'error')).toMatchObject({ code: 'kitchen.station_in_use' });
  });

  it('reads the stations alone: no list of the routing under them', async () => {
    const s = await setup();
    await s.show([GRILL]);
    expect(s.params('kitchen.routing.list')).toEqual([]);
    expect(s.params('kitchen.station.list')).toEqual([{ sort: 'sort_order', limit: 50, offset: 0 }]);
  });

  it('a cook sees the stations but runs none of them', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show([GRILL]);
    expect(prop(s.stations(), 'actions')).toEqual([]);
    expect(prop(s.stations(), 'primaryAction')).toBeUndefined();
  });

  it('says when there is nothing yet', async () => {
    const s = await setup();
    await s.show([]);
    expect(s.find('kitchen-stations-empty').text()).toContain('No stations.');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([GRILL]);
    expect(prop(s.stations(), 'searchPlaceholder')).toBe('Buscar estación…');
    expect(s.wrapper.text()).toContain('Pantalla y papel');
  });
});

describe('StationsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});
