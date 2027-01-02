// The window of a table in «Service» (WORKBOOK «Plano de sala»; TABLE-F10 to F17, F21, F32):
// - free or reserved, or Occupied only by an order from its QR that waits (no check yet): the guests prompt (or «Seat»
//   with the prompt off) and the customer; seating opens its check; a table that cannot be seated says why, in the
//   words of the server, and stays to pick another;
// - blocked: why it cannot be seated;
// - occupied: guests, since when, who serves, the customer, Transfer, Merge (pick the destination on the
//   plan), Split check, Guests, Remove table and Close table; with two checks, which one first. Opened to
//   open a check (a tap on a split table), it only lists the checks and hands the one chosen to the plan.
import { describe, expect, it } from 'vitest';

import { click, EMPLOYEE, ionChecked, mountTable, resultFrame, settle } from '../__tests__/mount-table';
import { business, NOW, occupied, SETTINGS, tableRow } from '../__tests__/tables';
import type { TableOut } from '../../../../frontend/generated/operation-types/table';
import CustomerSearch from '../../../customer/frontend/components/CustomerSearch.vue';
import TableSheet from './TableSheet.vue';

const SESSION = { id: 's1', status: 'open' };

/** Table 4 split in two checks: the first one's and Ana's. */
function split(): TableOut {
  const table = occupied();
  table.checks = [...table.checks, { ...table.checks[0], id: 's2', order_id: 'o2', guests_count: 1, customer_name: 'Ana García', split_from_id: 's1' }];
  return table;
}

async function sheet(
  table: TableOut,
  options: {
    settings?: Record<string, unknown>;
    answers?: Record<string, [number, unknown]>;
    session?: typeof EMPLOYEE;
    locale?: 'en' | 'es';
    intent?: 'check' | 'actions';
  } = {},
) {
  const m = await mountTable(TableSheet, {
    props: { open: true, table, settings: { ...SETTINGS, ...options.settings }, now: NOW, intent: options.intent },
    answers: options.answers ?? {},
    session: options.session,
    locale: options.locale,
  });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await settle();
  const el = (name: string) => m.inDoc(`table-sheet-${name}`) as (HTMLElement & { disabled?: boolean }) | null;
  const guest = (name: string) => m.inDoc(`table-guests-${name}`) as HTMLElement;
  const closed = () => m.wrapper.props('open') === false;
  return { ...m, el, guest, closed };
}

describe('TableSheet · a free or reserved table', () => {
  it('asks the guests with the table’s capacity and seats them, then closes', async () => {
    const s = await sheet(tableRow({ capacity: 6 }), { answers: { '/api/table/sessions/open': [201, SESSION] } });
    expect(s.inDoc('table-sheet')?.getAttribute('aria-label')).toBe('Table 4');
    expect(s.guest('value').textContent?.trim()).toBe('6');
    await click(s.guest('quick-2'));
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/table/sessions/open', query: {}, body: { table_id: 't1', guests_count: 2 } }]);
    expect(s.closed()).toBe(true);
  });

  it('a reserved table starts from the reservation’s party and shows whose it is', async () => {
    const hold = { label: 'Ana', erased: false, held_from: '2026-10-14T19:30:00Z', held_until: '2026-10-14T21:30:00Z', party_size: 3, reserving: true };
    const s = await sheet(tableRow({ status: 'reserved', hold }));
    expect(s.guest('value').textContent?.trim()).toBe('3');
    expect(s.el('hold')?.textContent).toContain('Reservation: Ana · 9:30 PM · 3 pax');
  });

  describe('a table Reserved by reservations asks whose party sits first (TABLE-F28)', () => {
    const reservation = (id: string, label: string, party_size: number, held_from: string) => ({ reservation_id: id, label, erased: false, held_from, party_size });
    const reserved = (overrides: Partial<TableOut> = {}) =>
      tableRow({
        status: 'reserved',
        capacity: 6,
        reservations: [reservation('r-ana', 'Ana', 2, '2026-10-14T17:00:00Z'), reservation('r-bea', 'Bea', 4, '2026-10-14T19:00:00Z')],
        ...overrides,
      });

    it('lists each reservation and «No reservation», and nothing is seated until one is picked', async () => {
      const s = await sheet(reserved());
      expect(s.inDoc('table-guests')).toBeNull();
      expect(s.el('party-r-ana')?.textContent).toContain('Ana · 7:00 PM · 2 pax');
      expect(s.el('party-r-bea')?.textContent).toContain('Bea · 9:00 PM · 4 pax');
      expect(s.el('party-walk-in')?.textContent).toContain('No reservation');
      expect(s.sent()).toEqual([]);
    });

    it('the reservation picked starts from its party, shows whose it is and is the one seated', async () => {
      const s = await sheet(reserved(), { answers: { '/api/table/sessions/open': [201, SESSION] } });
      await click(s.el('party-r-bea'));
      expect(s.el('hold')?.textContent).toContain('Reservation: Bea · 9:00 PM · 4 pax');
      expect(s.guest('value').textContent?.trim()).toBe('4');
      await click(s.guest('confirm'));
      expect(s.sent().map((call) => call.body)).toEqual([{ table_id: 't1', guests_count: 4, reservation_id: 'r-bea' }]);
    });

    it('«No reservation» seats a walk-in with the table’s seats and leaves the reservations waiting', async () => {
      const s = await sheet(reserved(), { settings: { prompt_guests_on_seat: false }, answers: { '/api/table/sessions/open': [201, SESSION] } });
      await click(s.el('party-walk-in'));
      expect(s.el('hold')).toBeNull();
      await click(s.el('seat'));
      expect(s.sent().map((call) => call.body)).toEqual([{ table_id: 't1', walk_in: true }]);
    });

    it('back from the guests goes back to whose party it is', async () => {
      const s = await sheet(reserved());
      await click(s.el('party-r-ana'));
      await click(s.guest('back'));
      expect(s.el('party-r-ana')).not.toBeNull();
      expect(s.closed()).toBe(false);
    });

    it('in Spanish', async () => {
      const s = await sheet(reserved(), { locale: 'es' });
      expect(s.el('party-walk-in')?.textContent).toContain('Sin reserva');
      expect(s.el('party-question')?.textContent).toContain('¿De quién es el grupo?');
    });
  });

  it('with the prompt off, «Seat» seats with the table’s capacity in one tap', async () => {
    const s = await sheet(tableRow(), { settings: { prompt_guests_on_seat: false }, answers: { '/api/table/sessions/open': [201, SESSION] } });
    expect(s.inDoc('table-guests')).toBeNull();
    await click(s.el('seat'));
    expect(s.sent().map((call) => call.body)).toEqual([{ table_id: 't1' }]);
  });

  it('a table that cannot be seated says why, in the words of the server, and stays open to pick another', async () => {
    const refused = { error: { code: 'table.table_not_available', message: 'Table out of service.' } };
    const s = await sheet(tableRow(), { answers: { '/api/table/sessions/open': [409, refused] } });
    await click(s.guest('quick-2'));
    expect(s.el('error')?.textContent).toContain('Table out of service.');
    expect(s.closed()).toBe(false);
  });

  it('seats with the customer picked, and says so when Customers could not put her on the check', async () => {
    const ana = { customer_id: 'c1', customer_name: 'Ana García', customer_tax_id: '', customer_address: '', customer_country: '' };
    const s = await sheet(tableRow(), { answers: { '/api/table/sessions/open': [201, { ...SESSION, customer_id: null }] } });
    s.wrapper.findComponent(CustomerSearch).vm.$emit('update:modelValue', ana);
    await settle();
    await click(s.guest('quick-2'));
    expect(s.sent().map((call) => call.body)).toEqual([{ table_id: 't1', guests_count: 2, customer_id: 'c1' }]);
    expect(s.el('warning')?.textContent).toContain('The table is seated, but the customer could not be put on its check.');
    expect(s.closed()).toBe(false);
  });

  it('a table Occupied only by an order from its QR that waits has no check yet: it seats a party as a free one', async () => {
    const s = await sheet(tableRow({ status: 'occupied', checks: [] }), { answers: { '/api/table/sessions/open': [201, SESSION] } });
    expect(s.guest('value').textContent?.trim()).toBe('4');
    await click(s.guest('quick-2'));
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/table/sessions/open', query: {}, body: { table_id: 't1', guests_count: 2 } }]);
  });

  it('a blocked table says why it cannot be seated, with nothing to press', async () => {
    const s = await sheet(tableRow({ status: 'blocked', blocked: true }));
    expect(s.el('blocked')?.textContent).toContain('Table out of service: it cannot be seated until it is unblocked.');
    expect(s.inDoc('table-guests')).toBeNull();
    expect(s.el('seat')).toBeNull();
  });

  it('a table blocked elsewhere while it was being seated says why once, not twice', async () => {
    const words = 'Table out of service: it cannot be seated until it is unblocked.';
    const refused = { error: { code: 'table.table_not_available', message: words } };
    const s = await sheet(tableRow(), { answers: { '/api/table/sessions/open': [409, refused] } });
    await click(s.guest('quick-2'));
    expect(s.el('error')?.textContent).toContain(words);
    await s.wrapper.setProps({ table: tableRow({ status: 'blocked', blocked: true }) });
    await settle();
    expect(s.el('blocked')?.textContent).toContain(words);
    expect(s.el('error')).toBeNull();
  });
});

describe('TableSheet · an occupied table', () => {
  it('says whose the next reservation of the table is, also while a check is chosen, and nothing without one', async () => {
    const hold = { label: 'Maximiliana Fernández de la Concepción', erased: false, held_from: '2026-10-14T20:30:00Z', held_until: '2026-10-14T22:30:00Z', party_size: 4, reserving: false };
    for (const table of [occupied({ hold }), { ...split(), hold }]) {
      const s = await sheet(table);
      expect(s.el('hold')?.textContent).toContain('Reservation: Maximiliana Fernández de la Concepción · 10:30 PM · 4 pax');
      s.wrapper.unmount();
    }
    expect((await sheet(occupied())).el('hold')).toBeNull();
  });

  it('says the guests, since when and who serves, with the table’s actions and no Charge: a tap on the table opens its check', async () => {
    const s = await sheet(occupied());
    expect(s.el('summary')?.textContent).toContain('3 guests');
    expect(s.el('summary')?.textContent).toContain('Since 9:05 PM · 35 min');
    expect(s.el('summary')?.textContent).toContain('Served by Luis');
    expect(s.el('action-charge')).toBeNull();
    const actions = ['transfer', 'merge', 'split', 'guests', 'park', 'close'];
    expect(actions.filter((action) => s.el(`action-${action}`) !== null)).toEqual(actions);
  });

  it.each([
    ['en', 'Bill €42.50', 'Bill €60.00'],
    ['es', 'Cuenta 42,50 €', 'Cuenta 60,00 €'],
  ] as const)('says what its checks add up to, as the plan does under a table that has room for it (%s, TABLE-F33)', async (locale, one, both) => {
    const s = await sheet(occupied(), { locale });
    await s.live();
    expect(s.el('bill')).toBeNull();
    await s.result('base.business.get', business());
    expect(s.el('bill')?.textContent?.replace(/\u00a0/g, ' ').trim()).toBe(one);
    s.wrapper.unmount();
    const t = await sheet({ ...split(), amount: 6000 }, { locale });
    await t.live();
    await t.result('base.business.get', business());
    expect(t.el('bill')?.textContent?.replace(/\u00a0/g, ' ').trim()).toBe(both);
  });

  it.each([
    ['en', '1 guest · Since', 'Table 4 · 1 guest. The table is freed'],
    ['es', '1 comensal · Desde', 'Mesa 4 · 1 comensal. La mesa queda libre'],
  ] as const)('one guest is said in the singular (%s, hub#462)', async (locale, summary, impact) => {
    const [check] = occupied().checks;
    const s = await sheet(occupied({ guests: 1, checks: [{ ...check, guests_count: 1 }] }), { locale });
    expect(s.el('summary')?.textContent).toContain(summary);
    await click(s.el('action-close'));
    expect(s.el('close-impact')?.textContent).toContain(impact);
  });

  it('Transfer and Merge pick the destination on the plan', async () => {
    const s = await sheet(occupied());
    await click(s.el('action-transfer'));
    expect(s.wrapper.emitted('pick')?.[0]?.[0]).toMatchObject({ mode: 'transfer', check: { id: 's1' } });
    expect(s.closed()).toBe(true);
  });

  it('corrects the guests', async () => {
    const s = await sheet(occupied(), { answers: { '/api/table/sessions/set_guests': [200, SESSION] } });
    await click(s.el('action-guests'));
    expect(s.guest('value').textContent?.trim()).toBe('3');
    await click(s.guest('more'));
    await click(s.guest('confirm'));
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/table/sessions/set_guests', { id: 's1', guests_count: 4 }]]);
  });

  it('Remove table parks the check', async () => {
    const s = await sheet(occupied(), { answers: { '/api/table/sessions/park': [200, SESSION] } });
    await click(s.el('action-park'));
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/table/sessions/park', { id: 's1' }]]);
    expect(s.closed()).toBe(true);
  });

  it('Close table asks first, and a check still open in Sales is refused with the reason', async () => {
    const refused = { error: { code: 'table.session_bill_open', message: 'This table’s bill is still open in Sales.' } };
    const s = await sheet(occupied(), { answers: { '/api/table/sessions/close': [409, refused] } });
    await click(s.el('action-close'));
    expect(s.el('close-impact')?.textContent).toContain('Table 4 · 3 guests. The table is freed');
    await click(s.el('close-confirm'));
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/table/sessions/close', { id: 's1', order_id: 'o1' }]]);
    expect(s.el('error')?.textContent).toContain('This table’s bill is still open in Sales.');
    expect(s.closed()).toBe(false);
  });

  it.each([
    ['the count changes', 'more'],
    ['the person goes back', 'back'],
  ])('a refusal goes when %s', async (_, button) => {
    const refused = { error: { code: 'table.session_closed', message: 'That check is already closed.' } };
    const s = await sheet(occupied(), { answers: { '/api/table/sessions/set_guests': [409, refused] } });
    await click(s.el('action-guests'));
    await click(s.guest('confirm'));
    expect(s.el('error')?.textContent).toContain('That check is already closed.');
    await click(s.guest(button));
    expect(s.el('error')).toBeNull();
    if (button === 'back') return;
    await click(s.guest('confirm'));
    expect(s.el('error')?.textContent).toContain('That check is already closed.');
  });

  it('Split check moves the lines marked to a new check', async () => {
    const order = {
      id: 'o1',
      lines: [
        { id: 'l1', name: 'Coffee', quantity: '1', line_total: 150, unit: 'ud' },
        { id: 'l2', name: 'Steak', quantity: '1', line_total: 1800, unit: 'ud' },
      ],
    };
    const s = await sheet(occupied(), { answers: { '/api/table/sessions/split': [200, { session: SESSION, new_session: SESSION }] } });
    await click(s.el('action-split'));
    const stream = await s.live();
    stream.push(resultFrame(s.subId('sale.order.get', { order_id: 'o1' }), order, 1));
    await settle();
    await ionChecked(s.el('split-line-l2'), true);
    await click(s.el('split-confirm'));
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/table/sessions/split', { id: 's1', line_ids: ['l2'] }]]);
    expect(s.closed()).toBe(true);
  });

  it('with two checks, asks which one first', async () => {
    const s = await sheet(split());
    expect(s.el('action-transfer')).toBeNull();
    expect(s.el('check-s2')?.textContent).toContain('Ana García');
    await click(s.el('check-s2'));
    await click(s.el('action-transfer'));
    expect(s.wrapper.emitted('pick')?.[0]?.[0]).toMatchObject({ mode: 'transfer', check: { id: 's2' } });
    expect(s.wrapper.emitted('check')).toBeUndefined();
  });

  it('opened to open a check, lists the checks of a split table and hands the one chosen to the plan', async () => {
    const s = await sheet(split(), { intent: 'check' });
    expect(s.el('check-s1')?.textContent).toContain('Check 1');
    await click(s.el('check-s2'));
    expect(s.wrapper.emitted('check')).toEqual([['o2']]);
    expect(s.closed()).toBe(true);
    expect(s.el('action-transfer')).toBeNull();
  });

  it('a live repaint of the same table keeps the step and the choices on screen', async () => {
    // The plan is live: another device changing the room repaints this table (a new row, same id) while the
    // waiter is correcting the guests, splitting or closing; the window must not go back to its first step.
    const s = await sheet(occupied());
    await click(s.el('action-guests'));
    await click(s.guest('more'));
    await s.wrapper.setProps({ table: occupied({ waiter_name: 'Luis' }) });
    await settle();
    expect(s.guest('value').textContent?.trim()).toBe('4');
    await click(s.guest('back'));
    await click(s.el('action-close'));
    await s.wrapper.setProps({ table: occupied() });
    await settle();
    expect(s.el('close-confirm')).not.toBeNull();
    // Another table is another window: it starts over.
    await s.wrapper.setProps({ table: occupied({ id: 't9', number: '9' }) });
    await settle();
    expect(s.el('close-confirm')).toBeNull();
    expect(s.el('action-guests')).not.toBeNull();
  });

  it('a person who may not move checks sees no Transfer nor Merge', async () => {
    const s = await sheet(occupied(), { session: { ...EMPLOYEE, permissions: EMPLOYEE.permissions.filter((p) => p !== 'table.transfer_session') } });
    expect(s.el('action-transfer')).toBeNull();
    expect(s.el('action-merge')).toBeNull();
    expect(s.el('action-guests')).not.toBeNull();
  });
});

