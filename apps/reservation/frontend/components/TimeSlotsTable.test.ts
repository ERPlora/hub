// Availability › Time slots (RESERVATION-F01): Day («Thursday · 8:00 PM»), To, Max and Max guests, with «Add slot» and
// «Remove» (asks first) for whoever may change them.
import { ConfirmDialog, DataTable } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { layOutPhone } from '../../../../frontend/testing/table-box';
import { itGivesWayToTheAppOff } from '../__tests__/availability-views';
import { EMPLOYEE, flush, type MountOptions, mountReservation, page } from '../__tests__/mount-reservation';
import { slotRow } from '../__tests__/rows';
import SlotFormModal from './SlotFormModal.vue';
import TimeSlotsTable from './TimeSlotsTable.vue';

const OP = 'reservation.time_slot.list';
const TESTID = 'reservation-availability-slots';

async function setup(options: MountOptions = {}) {
  const m = await mountReservation(TimeSlotsTable, { path: '/reservation/availability?view=slots', props: { weekday: 3 }, ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const tprop = (name: string) => (table().props() as Record<string, unknown>)[name];
  const rows = () => m.wrapper.findAll(`[data-testid="${TESTID}-row"]`);
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id')!);
  const show = () => m.result(OP, page([slotRow(), slotRow({ id: 'ts2', day_of_week: 5, start_time: '13:00:00', end_time: '16:00:00', max_covers: 30 })]));
  const removing = () => m.wrapper.findComponent(ConfirmDialog);
  return { ...m, table, tprop, cells, show, removing };
}

describe('TimeSlotsTable', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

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
  });

  it('a removal the server refuses says why in a toast, which leaves the list where it is', async () => {
    const s = await setup();
    await s.show();
    s.table().vm.$emit('action', { actionId: 'remove', row: slotRow() });
    await flush();
    s.answer(409, { error: { code: 'reservation.slot_in_use', message: 'That slot still has reservations to come.' } });
    s.removing().vm.$emit('confirm');
    await flush();
    expect(toastError).toHaveBeenCalledWith('That slot still has reservations to come.');
    expect(s.removing().props('open')).toBe(false);
    expect(s.find('reservation-availability-slots-page-error').exists()).toBe(false);
  });

  it('on a phone keeps the end of each slot', async () => {
    layOutPhone();
    const s = await setup();
    await s.show();
    expect(columnHeaders(s.table())).toEqual(['Day', 'To']);
    expect(await openRow(s.table(), 'ts1')).toEqual({ Max: '10', 'Max guests': '—' });
  });

  it('names its «Add» for what it adds, so a screen reader tells it apart', async () => {
    const s = await setup();
    expect((s.tprop('labels') as { add: string }).add).toBe('Add slot');
  });

  it('the host only looks', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show();
    expect([s.tprop('addable'), s.tprop('actions')]).toEqual([false, []]);
  });

  itGivesWayToTheAppOff(setup, OP, TESTID);

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show();
    expect(s.cells(0)[0]).toBe('Jueves · 20:00');
  });
});
