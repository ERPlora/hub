// «Choose table» by zone (SALE-F19): with two or more zones with tables, a strip of zone tabs in the zones' order
// shows one zone at a time, the check's own zone first if it has a table; the search looks in every zone.
import { describe, expect, it, vi } from 'vitest';

import { click, errorFrame, ionValue } from '../../__tests__/mount-sale';
import { FLOOR, FLOOR_SET, LIST, page, setup, table, tableCheck, WAITER, zone, ZONES } from './__tests__/table-picker';

vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  syncSearchbarInputName: (await import('../../__tests__/searchbar-name')).recordSearchbarName,
}));

const ROOM = [
  zone({ id: 'z1', name: 'Dining room', color: 'primary', table_count: 2 }),
  zone({ id: 'z2', name: 'Terrace', color: 'tertiary', sort_order: 1, table_count: 1 }),
  zone({ id: 'z3', name: 'Bar', color: 'warning', sort_order: 2, table_count: 0 }),
];
const TABLES = [
  table({ id: 't1', number: '1', zone_id: 'z1', zone_name: 'Dining room' }),
  table({ id: 't2', number: '2', zone_id: 'z1', zone_name: 'Dining room' }),
  table({ id: 't3', number: '1', zone_id: 'z2', zone_name: 'Terrace' }),
];

type Picker = Awaited<ReturnType<typeof setup>>;
const tiles = (m: Picker) => m.wrapper.findAll('[data-testid^="pos-table-tile-"]').map((tile) => tile.attributes('data-testid'));
const tabNames = (m: Picker) => m.wrapper.findAll('[data-testid^="pos-table-zone-"] [data-part="zone-name"]').map((name) => name.text());
const strip = (m: Picker) => m.find('pos-table-zones').element as HTMLElement & { value?: string };
async function pick(m: Picker, zoneId: string) {
  await ionValue(m.find('pos-table-zones').element, zoneId);
}

describe('TablePicker: the zones', () => {
  it('a tab per zone with tables in service, in the zones’ order, named without counts; the first zone’s tables only', async () => {
    const m = await setup({}, { locale: 'es' });
    await m.tables(TABLES, ROOM);
    expect(tabNames(m)).toEqual(['Dining room', 'Terrace']);
    expect(m.wrapper.find('[data-part="zone-count"]').exists()).toBe(false);
    expect(strip(m).getAttribute('aria-label')).toBe('Zonas');
    expect(strip(m).value).toBe('z1');
    expect(tiles(m)).toEqual(['pos-table-tile-t1', 'pos-table-tile-t2']);
  });

  it('another tab shows that zone’s tables at once, without asking the server again', async () => {
    const m = await setup();
    await m.tables(TABLES, ROOM);
    await pick(m, 'z2');
    expect(strip(m).value).toBe('z2');
    expect(tiles(m)).toEqual(['pos-table-tile-t3']);
    expect(m.params(LIST)).toEqual([{ search: '', in_service: true, sort: 'number', limit: 100, offset: 0 }]);
  });

  it('opens on the zone of the check’s table', async () => {
    const m = await setup({ seat: tableCheck({ table_id: 't3', zone_id: 'z2' }) });
    await m.tables(TABLES, ROOM);
    expect(strip(m).value).toBe('z2');
    expect(tiles(m)).toEqual(['pos-table-tile-t3']);
  });

  it('a check seated in a zone without a tab opens on the first zone', async () => {
    const m = await setup({ seat: tableCheck({ table_id: 't9', zone_id: 'z9' }) });
    await m.tables(TABLES, ROOM);
    expect(strip(m).value).toBe('z1');
    expect(tiles(m)).toEqual(['pos-table-tile-t1', 'pos-table-tile-t2']);
  });

  it('with one zone with tables there is no strip: all the tables in service are shown', async () => {
    const m = await setup();
    await m.tables([table({ id: 't1' }), table({ id: 't9', zone_id: null, zone_name: null })], [zone(), zone({ id: 'z2', table_count: 0 })]);
    expect(m.wrapper.find('[data-testid="pos-table-zones"]').exists()).toBe(false);
    expect(tiles(m)).toEqual(['pos-table-tile-t1', 'pos-table-tile-t9']);
  });

  it('the search looks in every zone, with no tab chosen; a tab clears the search and shows its zone', async () => {
    const m = await setup();
    await m.tables(TABLES, ROOM);
    const bar = m.wrapper.find('ion-searchbar').element;
    await ionValue(bar, '1', 'ionInput');
    await m.reopen();
    expect(m.params(LIST)).toEqual([{ search: '1', in_service: true, sort: 'number', limit: 100, offset: 0 }]);
    await m.result(LIST, page([TABLES[0], TABLES[2]]));
    expect(tiles(m)).toEqual(['pos-table-tile-t1', 'pos-table-tile-t3']);
    expect(['z1', 'z2']).not.toContain(strip(m).value);
    await pick(m, 'z2');
    expect(bar.value).toBe('');
    expect(m.params(LIST)[0].search).toBe('');
    expect(tiles(m)).toEqual(['pos-table-tile-t3']);
  });

  it('until the search is answered, the zone’s tables stay: the tables of every zone never show mixed', async () => {
    const m = await setup();
    await m.tables(TABLES, ROOM);
    await ionValue(m.wrapper.find('ion-searchbar').element, '1', 'ionInput');
    expect(tiles(m)).toEqual(['pos-table-tile-t1', 'pos-table-tile-t2']);
    await m.reopen();
    await m.result(LIST, page([TABLES[0], TABLES[2]]));
    expect(tiles(m)).toEqual(['pos-table-tile-t1', 'pos-table-tile-t3']);
    await ionValue(m.wrapper.find('ion-searchbar').element, '12', 'ionInput');
    expect(tiles(m)).toEqual(['pos-table-tile-t1', 'pos-table-tile-t3']);
  });

  it('waits for the zones before showing any table, so tables of every zone never show mixed', async () => {
    const m = await setup();
    await m.result(FLOOR, FLOOR_SET);
    await m.result(LIST, page(TABLES));
    expect(tiles(m)).toEqual([]);
    expect(m.find('pos-table-loading').exists()).toBe(true);
    await m.result(ZONES, page(ROOM));
    expect(tiles(m)).toEqual(['pos-table-tile-t1', 'pos-table-tile-t2']);
  });

  it('zones that cannot be loaded are said, with «Retry»', async () => {
    const m = await setup();
    await m.result(FLOOR, FLOOR_SET);
    m.net.lastStream().push(errorFrame(m.subId(ZONES), 'internal_error'));
    await m.reopen();
    expect(m.find('pos-table-load-error').text()).toContain('The tables could not be loaded.');
    const before = m.net.streams.length;
    await click(m.find('pos-table-retry').element);
    await m.reopen();
    expect(m.net.streams.length).toBeGreaterThan(before);
  });

  it('whoever may not see the zones is not asked for them: all the tables in service are shown', async () => {
    const blind = { ...WAITER, permissions: WAITER.permissions.filter((p) => p !== 'table.view_zone') };
    const m = await setup({}, { session: blind });
    expect(m.params(ZONES)).toEqual([]);
    await m.result(FLOOR, FLOOR_SET);
    await m.result(LIST, page(TABLES));
    expect(m.wrapper.find('[data-testid="pos-table-zones"]').exists()).toBe(false);
    expect(tiles(m)).toEqual(['pos-table-tile-t1', 'pos-table-tile-t2', 'pos-table-tile-t3']);
  });
});
