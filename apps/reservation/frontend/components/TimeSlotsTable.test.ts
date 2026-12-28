// Availability › Time slots (RESERVATION-F01): Day («Thursday · 8:00 PM»), To, Max and Max guests, with «Add slot» and
// «Remove» (asks first) for whoever may change them.
import { ConfirmDialog } from '@erplora/ui/components';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { layOutPhone } from '../../../../frontend/testing/table-box';
import { itActsLikeAnAvailabilityList, tableOf } from '../__tests__/availability-views';
import { flush, type MountOptions, mountReservation, page } from '../__tests__/mount-reservation';
import { slotRow } from '../__tests__/rows';
import SlotFormModal from './SlotFormModal.vue';
import TimeSlotsTable from './TimeSlotsTable.vue';

const OP = 'reservation.time_slot.list';
const TESTID = 'reservation-availability-slots';

async function setup(options: MountOptions = {}) {
  const m = await mountReservation(TimeSlotsTable, { path: '/reservation/availability?view=slots', props: { weekday: 3 }, ...options });
  await m.live();
  const show = () => m.result(OP, page([slotRow(), slotRow({ id: 'ts2', day_of_week: 5, start_time: '13:00:00', end_time: '16:00:00', max_covers: 30 })]));
  const removing = () => m.wrapper.findComponent(ConfirmDialog);
  return { ...m, ...tableOf(m, TESTID), show, removing };
}

describe('TimeSlotsTable', () => {
  it('follows the slots by their day, under the prefix of their view in the address', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'day_of_week', limit: 50, offset: 0 }]);
    expect(s.tprop('routeQuery')).toBe('slots');
  });

  it('lists the slots with their day, and adds and removes them', async () => {
    const s = await setup();
    await s.show();
    expect(columnHeaders(s.table())).toEqual(['Day', 'To', 'Max', 'Max guests']);
    expect(s.cells(0)).toEqual(['Thursday · 8:00 PM', '11:30 PM', '10', '—']);
    expect(s.cells(1)).toEqual(['Saturday · 1:00 PM', '4:00 PM', '10', '30']);
    s.table().vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(SlotFormModal).props()).toMatchObject({ open: true, weekday: 3 });
    s.table().vm.$emit('action', { actionId: 'remove', row: slotRow() });
    await flush();
    expect([s.removing().props('open'), s.removing().props('testid'), s.removing().props('message')]).toEqual([
      true,
      'reservation-availability-remove-slot',
      'Thursday 8:00 PM–11:30 PM. No more reservations are taken in it; the ones it has stay.',
    ]);
    s.answer(200, { id: 'ts1' });
    s.removing().vm.$emit('confirm');
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/reservation/time_slots/delete', query: {}, body: { id: 'ts1' } }]);
    expect(s.removing().props('open')).toBe(false);
  });

  it('on a phone keeps the end of each slot', async () => {
    layOutPhone();
    const s = await setup();
    await s.show();
    expect(columnHeaders(s.table())).toEqual(['Day', 'To']);
    expect(await openRow(s.table(), 'ts1')).toEqual({ Max: '10', 'Max guests': '—' });
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show();
    expect(s.cells(0)[0]).toBe('Jueves · 20:00');
  });

  itActsLikeAnAvailabilityList(setup, {
    op: OP,
    testid: TESTID,
    add: 'Add slot',
    filter: { day_of_week: '1' },
    empty: 'No time slots.',
    noMatches: 'No time slot matches the filters.',
  });
});
