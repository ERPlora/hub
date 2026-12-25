// «Choose table» (SALE-F19; Tables' TABLE-F10, F12, F13): the tables in service searched on the server,
// as tiles that draw each table as the floor plan does (number, zone, seats, status, the reservation's
// name and time); only a free or reserved one can be tapped. A tap seats the check on screen there (`table.session.open` with
// its `order_id`), or — with no check yet — lets Tables open one titled with the table; a parked table
// check is seated again (`table.session.restore`). «Remove from table» parks the check's seat. Refusals
// stay in the sheet in the server's words. Sales talks to Tables only through operation names.
import { TableGlyph } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { click, errorFrame, ionValue } from '../../__tests__/mount-sale';
import { namesGiven } from '../../__tests__/searchbar-name';
import { FLOOR, FLOOR_SET, HOLD, LIST, page, setup, table, tableCheck, WAITER, ZONES } from './__tests__/table-picker';
import { shortTime } from './till';

vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  syncSearchbarInputName: (await import('../../__tests__/searchbar-name')).recordSearchbarName,
}));

describe('TablePicker: the tables', () => {
  it('asks the server for the tables in service in number order, the zones in service in their order, and whether the floor is set up', async () => {
    const m = await setup({}, { locale: 'es' });
    expect(m.find('pos-table-title').text()).toBe('Elegir mesa');
    expect(m.params(LIST)).toEqual([{ search: '', in_service: true, sort: 'number', limit: 100, offset: 0 }]);
    expect(m.params(ZONES)).toEqual([{ is_active: true, sort: 'sort_order', limit: 100, offset: 0 }]);
    expect(m.params(FLOOR)).toEqual([{}]);
    expect(m.find('pos-table-loading').text()).toBe('Cargando mesas…');
  });

  it('paints each table in its status: number, zone, seats, status and the reservation', async () => {
    const m = await setup();
    await m.tables([
      table(),
      table({ id: 't2', number: '5', status: 'occupied', guests: 2 }),
      table({ id: 't3', number: '6', status: 'reserved', hold: HOLD }),
      table({ id: 't4', number: '7', status: 'blocked', blocked: true, zone_name: null }),
    ]);
    const tile = (id: string) => m.find(`pos-table-tile-${id}`);
    /** What the tile says, line by line, after the drawn table. */
    const lines = (id: string) => [...tile(id).element.children].slice(1).map((line) => line.textContent ?? '');
    const time = shortTime(HOLD.held_from, 'en', 'Europe/Madrid');
    expect(lines('t1')).toEqual(['4', 'Terrace', '4 pax', 'Available']);
    expect(lines('t3')).toEqual(['6', 'Terrace', '4 pax', 'Reserved', `Marta${time}`]);
    expect(tile('t3').findAll('.pos-table-tile__hold span').map((part) => part.text())).toEqual(['Marta', time]);
    expect(tile('t3').attributes('title')).toBe(`Marta (4) · ${time}`);
    expect(lines('t4')).toEqual(['7', '4 pax', 'Blocked']);
  });

  it('draws each table as the floor plan does: its status, shape, seats and guests, so occupied is the plan’s blue', async () => {
    const m = await setup();
    await m.tables([
      table(),
      table({ id: 't2', number: '5', status: 'occupied', guests: 2, shape: 'rectangle', capacity: 6, width: 160, height: 80 }),
      table({ id: 't3', number: '6', status: 'reserved', shape: 'round' }),
      table({ id: 't4', number: '7', status: 'blocked' }),
    ]);
    const glyph = (id: string) => m.find(`pos-table-tile-${id}`).findComponent(TableGlyph);
    expect(glyph('t2').props()).toEqual({
      variant: 'mini',
      table: { status: 'occupied', shape: 'rectangle', capacity: 6, guests: 2, ratio: 2, tone: 'normal', progress: 0 },
    });
    expect(['t1', 't3', 't4'].map((id) => glyph(id).props('table'))).toEqual([
      { status: 'available', shape: 'square', capacity: 4, guests: null, ratio: 1, tone: 'normal', progress: 0 },
      { status: 'reserved', shape: 'round', capacity: 4, guests: null, ratio: 1, tone: 'normal', progress: 0 },
      { status: 'blocked', shape: 'square', capacity: 4, guests: null, ratio: 1, tone: 'normal', progress: 0 },
    ]);
    expect(m.find('pos-table-tile-t2').find('.pos-table-tile__glyph').attributes('data-shape')).toBe('rectangle');
  });

  it('only a free or reserved table can be tapped; the others say why', async () => {
    const m = await setup();
    await m.tables([
      table(),
      table({ id: 't2', status: 'occupied' }),
      table({ id: 't3', status: 'reserved' }),
      table({ id: 't4', status: 'blocked' }),
    ]);
    const disabled = (id: string) => (m.find(`pos-table-tile-${id}`).element as HTMLButtonElement).disabled;
    expect([disabled('t1'), disabled('t2'), disabled('t3'), disabled('t4')]).toEqual([false, true, false, true]);
    expect(m.find('pos-table-tile-t2').attributes('title')).toBe('Occupied: another check is at this table.');
    expect(m.find('pos-table-tile-t4').attributes('title')).toBe('Table out of service: it cannot be seated until it is unblocked.');
    await click(m.find('pos-table-tile-t2').element);
    expect(m.posts()).toEqual([]);
  });

  it('marks the table the check is at', async () => {
    const m = await setup({ seat: tableCheck({ table_id: 't2', table_number: '5' }) });
    await m.tables([table(), table({ id: 't2', number: '5', status: 'occupied' })]);
    expect(m.find('pos-table-tile-t2').attributes('aria-pressed')).toBe('true');
    expect(m.find('pos-table-tile-t2').attributes('title')).toBe('This check is at this table.');
    expect(m.find('pos-table-tile-t1').attributes('aria-pressed')).toBe('false');
  });

  it('searches on the server; nothing found is said', async () => {
    const m = await setup();
    await m.tables([table()]);
    await ionValue(m.wrapper.find('ion-searchbar').element, 'ter', 'ionInput');
    await m.reopen();
    expect(m.params(LIST)[0].search).toBe('ter');
    await m.result(LIST, page([]));
    expect(m.find('pos-table-empty').text()).toBe('No table matches your search.');
  });

  it('no table in service is said', async () => {
    const m = await setup();
    await m.tables([]);
    expect(m.find('pos-table-empty').text()).toBe('No table is in service.');
  });

  it('a floor not set up yet says where to set it up', async () => {
    const m = await setup({}, { locale: 'es' });
    await m.result(FLOOR, { usable_tables: 0, zones: 0 });
    await m.result(LIST, page([]));
    expect(m.find('pos-table-unset').text()).toBe('Aún no hay mesas. Créalas en Mesas → Plano de sala.');
    expect(m.wrapper.find('ion-searchbar').exists()).toBe(false);
    expect(m.find('pos-table-empty').exists()).toBe(false);
  });

  it('zones without a usable table are still a floor not set up: it is the tables that count', async () => {
    const m = await setup({}, { locale: 'es' });
    await m.result(FLOOR, { usable_tables: 0, zones: 2 });
    await m.result(LIST, page([]));
    expect(m.find('pos-table-unset').text()).toBe('Aún no hay mesas. Créalas en Mesas → Plano de sala.');
    expect(m.wrapper.find('ion-searchbar').exists()).toBe(false);
  });

  it('usable tables without any zone are a floor set up: the tables are offered, not the notice', async () => {
    const m = await setup();
    await m.result(FLOOR, { usable_tables: 1, zones: 0 });
    await m.result(ZONES, page([]));
    await m.result(LIST, page([table({ zone_id: null, zone_name: null })]));
    expect(m.find('pos-table-unset').exists()).toBe(false);
    expect(m.find('pos-table-tile-t1').exists()).toBe(true);
  });

  it('tables that cannot be loaded are said, with «Retry»', async () => {
    const m = await setup();
    m.net.lastStream().push(errorFrame(m.subId(LIST), 'internal_error'));
    await m.reopen();
    expect(m.find('pos-table-load-error').text()).toContain('The tables could not be loaded.');
    expect(m.find('pos-table-retry').exists()).toBe(true);
  });
});

/** The sheet refused a table another device has just taken. */
async function tableTaken() {
  const m = await setup();
  await m.tables([table()]);
  m.answer(409, { error: { code: 'table.table_not_available', message: 'Another device has just taken that table.' } });
  await click(m.find('pos-table-tile-t1').element);
  return m;
}

describe('TablePicker: seating', () => {
  it('a free table seats the check on screen there, and the sheet closes', async () => {
    const m = await setup();
    await m.tables([table()]);
    const seated = tableCheck();
    m.answer(200, seated);
    await click(m.find('pos-table-tile-t1').element);
    expect(m.posts()).toEqual([['/api/table/sessions/open', { table_id: 't1', order_id: 'o1' }]]);
    expect(m.picker().emitted('seated')).toEqual([[seated]]);
    expect(m.open.value).toBe(false);
  });

  it('with no check yet, Tables opens one for the table: it goes up', async () => {
    const m = await setup({ orderId: null });
    await m.tables([table({ status: 'reserved', hold: HOLD })]);
    const seated = tableCheck({ order_id: 'o9' });
    m.answer(200, seated);
    await click(m.find('pos-table-tile-t1').element);
    expect(m.posts()).toEqual([['/api/table/sessions/open', { table_id: 't1' }]]);
    expect(m.picker().emitted('seated')).toEqual([[seated]]);
  });

  it('a check whose table was taken away is seated again, not opened anew', async () => {
    const m = await setup({ parked: tableCheck({ id: 's7', status: 'parked', table_id: null, table_number: null }) });
    await m.tables([table()]);
    m.answer(200, tableCheck({ id: 's7' }));
    await click(m.find('pos-table-tile-t1').element);
    expect(m.posts()).toEqual([['/api/table/sessions/restore', { id: 's7', table_id: 't1' }]]);
    expect(m.open.value).toBe(false);
  });

  it('a refusal stays in the sheet in the server’s words; one it did not word says the screen’s', async () => {
    const m = await tableTaken();
    expect(m.find('pos-table-error').text()).toBe('Another device has just taken that table.');
    expect(m.open.value).toBe(true);
    expect(m.picker().emitted('seated')).toBeUndefined();
    m.answer(500, { error: { code: 'internal_error', message: 'Boom' } });
    await click(m.find('pos-table-tile-t1').element);
    expect(m.find('pos-table-error').text()).toBe('The check could not be seated at that table.');
  });

  it('a refusal goes as soon as another table is searched for', async () => {
    const m = await tableTaken();
    expect(m.find('pos-table-error').exists()).toBe(true);
    await ionValue(m.wrapper.find('ion-searchbar').element, '12', 'ionInput');
    expect(m.find('pos-table-error').exists()).toBe(false);
  });
});

describe('TablePicker: removing the table', () => {
  it('«Remove from table» is there only when the check has a table and the person may change it', async () => {
    const none = await setup();
    expect(none.find('pos-table-remove').exists()).toBe(false);
    const seat = tableCheck();
    const blind = await setup({ seat }, { session: { ...WAITER, permissions: WAITER.permissions.filter((p) => p !== 'table.change_session') } });
    expect(blind.find('pos-table-remove').exists()).toBe(false);
    const m = await setup({ seat }, { locale: 'es' });
    expect(m.find('pos-table-remove').text()).toBe('Quitar de la mesa');
  });

  it('parks the check’s seat: the table frees and the sheet closes', async () => {
    const m = await setup({ seat: tableCheck({ id: 's3' }) });
    m.answer(200, tableCheck({ id: 's3', status: 'parked', table_id: null }));
    await click(m.find('pos-table-remove').element);
    expect(m.posts()).toEqual([['/api/table/sessions/park', { id: 's3' }]]);
    expect(m.open.value).toBe(false);
  });

  it('a refused removal stays in the sheet', async () => {
    const m = await setup({ seat: tableCheck({ id: 's3' }) });
    m.answer(409, { error: { code: 'table.session_not_open', message: 'That check is not open.' } });
    await click(m.find('pos-table-remove').element);
    expect(m.find('pos-table-error').text()).toBe('That check is not open.');
    expect(m.open.value).toBe(true);
  });
});

describe('TablePicker: its search box', () => {
  it('is named by its hint in the person’s language, never Ionic’s English «search text»', async () => {
    const m = await setup({}, { locale: 'es' });
    const bar = m.wrapper.find('ion-searchbar').element;
    expect(namesGiven(bar).at(-1)).toBe('Buscar mesa…');
    await m.setLocale('en');
    expect(namesGiven(bar).at(-1)).toBe('Search a table…');
  });

  it('a search box that comes back (the floor set up meanwhile) is named too', async () => {
    const m = await setup({}, { locale: 'es' });
    await m.result(FLOOR, { usable_tables: 0, zones: 0 });
    expect(m.wrapper.find('ion-searchbar').exists()).toBe(false);
    await m.result(FLOOR, FLOOR_SET, {}, 2);
    expect(namesGiven(m.wrapper.find('ion-searchbar').element)).toEqual(['Buscar mesa…']);
  });
});
