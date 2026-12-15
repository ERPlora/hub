// Availability › Occupancy (RESERVATION-F05): a date with its opening hours and blocks above, and per slot of that day
// Slot, Reserved, Max, Guests and Available («Full» dimmed, «Outside opening hours»).
import { DataTable } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { layOutPhone } from '../../../../frontend/testing/table-box';
import { itGivesWayToTheAppOff } from '../__tests__/availability-views';
import { type MountOptions, mountReservation } from '../__tests__/mount-reservation';
import { dayOut, slotLoad } from '../__tests__/rows';
import OccupancyTable from './OccupancyTable.vue';

const OP = 'reservation.availability.day';
const TESTID = 'reservation-availability-occupancy';
const DAY = dayOut({
  hours_restricted: true,
  spans: [{ start: '2026-10-15T13:00:00', end: '2026-10-15T16:00:00' }],
  slots: [
    slotLoad({ id: 's-lunch', start_time: '13:00:00', end_time: '16:00:00', reserved: 2, covers: 6, available: 8 }),
    slotLoad({ id: 's-dinner', reserved: 10, covers: 40, available: 0, full: true, max_covers: 40, in_hours: false }),
  ],
  blocks: [{ id: 'b0', date: '2026-10-15', reason: 'Private event', is_full_day: false, blocked_from: '22:00:00', blocked_until: '23:00:00' }],
});

async function setup(options: MountOptions = {}) {
  const m = await mountReservation(OccupancyTable, { path: '/reservation/availability', props: { day: '2026-10-15' }, ...options });
  await m.wrapper.setProps({ 'onUpdate:day': (day: string) => m.wrapper.setProps({ day }) });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const rows = () => m.wrapper.findAll(`[data-testid="${TESTID}-row"]`);
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id')!);
  return { ...m, table, rows, cells };
}

describe('OccupancyTable', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-15T10:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('follows the occupancy of its day', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ date: '2026-10-15' }]);
  });

  it('gives each slot of the day what it holds; a full one dimmed with «Full», one outside the hours marked', async () => {
    const s = await setup();
    await s.result(OP, DAY);
    expect(s.find('reservation-availability-hours').text()).toBe('Opening hours: 1:00 PM–4:00 PM');
    expect(s.find('reservation-availability-blocks').text()).toBe('Blocked 10:00 PM–11:00 PM: Private event');
    expect(s.cells(0)).toEqual(['1:00 PM–4:00 PM', '2', '10', '6', '8']);
    expect(s.cells(1)).toEqual(['8:00 PM–11:30 PM', '10', '10', '40 / 40', 'Full Outside opening hours']);
    expect(s.rows()[1].find('.reservation-availability__full').exists()).toBe(true);
    // By their start, as the server gives them: the occupancy is not sorted (as the old table).
    const columns = (s.table().props() as { columns: Array<{ sortable?: boolean }> }).columns;
    expect(columns.map((column) => column.sortable)).toEqual([false, false, false, false, false]);
  });

  it('says when Schedules does not limit the day, or closes it', async () => {
    const s = await setup();
    await s.result(OP, dayOut());
    expect(s.find('reservation-availability-hours').text()).toBe('No confirmed opening hours in Schedules: they do not limit the book.');
    await s.result(OP, dayOut({ hours_restricted: true, spans: [] }), {}, 2);
    expect(s.find('reservation-availability-hours').text()).toBe('The business is closed this day (Schedules).');
  });

  // The date is the app's own calendar, never the device's; the occupancy is always of a day, so it has no «Clear».
  it('moves to a date picked in the app’s calendar', async () => {
    const s = await setup();
    await s.result(OP, DAY);
    const field = s.find('reservation-availability-date').element as HTMLElement & { label?: string; value?: string; readonly?: boolean; required?: boolean };
    expect([picked(field), field.value, field.label, field.readonly, field.required]).toEqual(['2026-10-15', '10/15/2026', 'Date', true, true]);
    await pick(field, '2026-10-17');
    expect(s.params(OP)).toEqual([{ date: '2026-10-17' }]);
    expect(field.value).toBe('10/17/2026');
  });

  it('on a phone keeps what is still free of each slot of the day', async () => {
    layOutPhone();
    const s = await setup();
    await s.result(OP, DAY);
    expect(columnHeaders(s.table())).toEqual(['Slot', 'Reserved', 'Available']);
    expect(await openRow(s.table(), 's-lunch')).toEqual({ Max: '10', Guests: '6' });
  });

  itGivesWayToTheAppOff(setup, OP, TESTID);

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(OP, DAY);
    expect(s.find('reservation-availability-hours').text()).toBe('Horario: 13:00–16:00');
    expect(s.cells(1)[4]).toBe('Lleno Fuera de horario');
  });
});
