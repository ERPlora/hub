// «Choose table» at a table its reservations paint Reserved (SALE-F19; Tables' TABLE-F12, TABLE-F28): before seating,
// whose party it is — one of those reservations or none — so Tables spends only that reservation's hold and
// Reservations marks it Seated with the check, as the floor plan does.
import { FloorPartyChoice } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { click } from '../../__tests__/mount-sale';
import { RESERVATIONS, setup, table, tableCheck } from './__tests__/table-picker';
import PosSheet from './PosSheet.vue';
import { shortTime } from './till';

const RESERVED = { status: 'reserved', reservations: RESERVATIONS };

async function atAReservedTable(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await setup(props, { locale });
  await m.tables([table(RESERVED)]);
  await click(m.find('pos-table-tile-t1').element);
  return { ...m, question: () => m.wrapper.findComponent(FloorPartyChoice), asking: () => asking(m) };
}

/** Whether the window of the question is open. */
function asking(m: Awaited<ReturnType<typeof setup>>): boolean {
  const sheet = m.wrapper.findAllComponents(PosSheet).find((one) => one.props('testid') === 'pos-table-party');
  return !!sheet?.props('open');
}

describe('TablePicker: whose party sits at a Reserved table', () => {
  it('a tap asks whose party it is, in a window named after the table, and seats nothing yet', async () => {
    const m = await atAReservedTable();
    expect(m.posts()).toEqual([]);
    expect(m.asking()).toBe(true);
    expect(m.find('pos-table-party-title').text()).toBe('Table 4 · Terrace');
    expect(m.find('pos-table-party-question').text()).toBe('Whose party is it?');
    expect(m.question().props('parties')).toEqual([
      { id: 'r1', text: `Ana · ${shortTime(RESERVATIONS[0].held_from, 'en', 'Europe/Madrid')} · 2 pax` },
      { id: 'r2', text: `Bea · ${shortTime(RESERVATIONS[1].held_from, 'en', 'Europe/Madrid')} · 4 pax` },
    ]);
    expect(m.find('pos-table-party-walk-in').text()).toBe('No reservation');
    expect(m.open.value).toBe(true);
  });

  it('asks it in the person’s language, and a reservation whose customer was erased says so', async () => {
    const erased = [{ ...RESERVATIONS[0], label: '', erased: true }];
    const m = await setup({}, { locale: 'es' });
    await m.tables([table({ status: 'reserved', reservations: erased })]);
    await click(m.find('pos-table-tile-t1').element);
    expect(m.find('pos-table-party-question').text()).toBe('¿De quién es el grupo?');
    expect(m.find('pos-table-party-walk-in').text()).toBe('Sin reserva');
    expect(m.wrapper.findComponent(FloorPartyChoice).props('parties')).toEqual([
      { id: 'r1', text: `Cliente borrado · ${shortTime(RESERVATIONS[0].held_from, 'es', 'Europe/Madrid')} · 2 pax` },
    ]);
  });

  it('a reservation picked seats the check on screen for that reservation, and both windows close', async () => {
    const m = await atAReservedTable();
    const seated = tableCheck();
    m.answer(200, seated);
    await click(m.find('pos-table-party-r2').element);
    expect(m.posts()).toEqual([['/api/table/sessions/open', { table_id: 't1', order_id: 'o1', reservation_id: 'r2' }]]);
    expect(m.picker().emitted('seated')).toEqual([[seated]]);
    expect(m.asking()).toBe(false);
    expect(m.open.value).toBe(false);
  });

  it('«No reservation» seats it as a party with none, leaving the reservations their table', async () => {
    const m = await atAReservedTable({ orderId: null });
    m.answer(200, tableCheck({ order_id: 'o9' }));
    await click(m.find('pos-table-party-walk-in').element);
    expect(m.posts()).toEqual([['/api/table/sessions/open', { table_id: 't1', walk_in: true }]]);
    expect(m.open.value).toBe(false);
  });

  it('while the seat goes, the choice waits for it with the one picked spinning', async () => {
    const m = await atAReservedTable();
    m.answerBy({ '/api/table/sessions/open': () => new Promise<Response>(() => {}) });
    await click(m.find('pos-table-party-r1').element);
    expect(m.question().props('pending')).toBe('r1');
  });

  it('a refusal closes the question and stays in «Choose table» in the server’s words, to pick another table', async () => {
    const m = await atAReservedTable();
    m.answer(409, { error: { code: 'table.table_not_available', message: 'Another device has just taken that table.' } });
    await click(m.find('pos-table-party-r1').element);
    expect(m.find('pos-table-error').text()).toBe('Another device has just taken that table.');
    expect(m.asking()).toBe(false);
    expect(m.open.value).toBe(true);
    expect(m.picker().emitted('seated')).toBeUndefined();
  });

  it('closing the question goes back to the tables with nothing seated', async () => {
    const m = await atAReservedTable();
    await click(m.find('pos-table-party-close').element);
    expect(m.asking()).toBe(false);
    expect(m.posts()).toEqual([]);
    expect(m.open.value).toBe(true);
  });

  it('a table no reservation paints (free, or set aside by hand) seats at once, with nothing asked', async () => {
    const m = await setup();
    await m.tables([table({ status: 'reserved', reservations: [] })]);
    m.answer(200, tableCheck());
    await click(m.find('pos-table-tile-t1').element);
    expect(m.posts()).toEqual([['/api/table/sessions/open', { table_id: 't1', order_id: 'o1' }]]);
  });

  it.each([
    ['r2', { reservation_id: 'r2' }],
    ['walk-in', { walk_in: true }],
  ])('a check whose table was taken away asks it too, and sits again saying so (%s)', async (choice, whose) => {
    const m = await atAReservedTable({ parked: tableCheck({ id: 's7', status: 'parked', table_id: null, table_number: null }) });
    expect(m.posts()).toEqual([]);
    expect(m.asking()).toBe(true);
    m.answer(200, tableCheck({ id: 's7' }));
    await click(m.find(`pos-table-party-${choice}`).element);
    expect(m.posts()).toEqual([['/api/table/sessions/restore', { id: 's7', table_id: 't1', ...whose }]]);
    expect(m.open.value).toBe(false);
  });
});
