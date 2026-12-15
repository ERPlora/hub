// Availability › Blocked dates (RESERVATION-F02): Date, Reason and Hours (the whole day or from–to), with «Add blocked
// date» and «Remove» (asks first) for whoever may change them.
import { ConfirmDialog, DataTable } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { columnHeaders, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { layOutPhone } from '../../../../frontend/testing/table-box';
import { itGivesWayToTheAppOff } from '../__tests__/availability-views';
import { EMPLOYEE, flush, type MountOptions, mountReservation, page } from '../__tests__/mount-reservation';
import { blockedRow } from '../__tests__/rows';
import BlockedDateFormModal from './BlockedDateFormModal.vue';
import BlockedDatesTable from './BlockedDatesTable.vue';

const OP = 'reservation.blocked_date.list';
const TESTID = 'reservation-availability-blocked';

async function setup(options: MountOptions = {}) {
  const m = await mountReservation(BlockedDatesTable, { path: '/reservation/availability?view=blocked', props: { day: '2026-10-15' }, ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const tprop = (name: string) => (table().props() as Record<string, unknown>)[name];
  const rows = () => m.wrapper.findAll(`[data-testid="${TESTID}-row"]`);
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id')!);
  const show = () =>
    m.result(OP, page([blockedRow(), blockedRow({ id: 'b2', date: '2026-12-31', reason: 'Gala', is_full_day: false, blocked_from: '20:00:00', blocked_until: '23:00:00' })]));
  const removing = () => m.wrapper.findComponent(ConfirmDialog);
  return { ...m, table, tprop, cells, show, removing };
}

describe('BlockedDatesTable', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('follows the blocked dates by date, under the prefix of their view in the address', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'date', limit: 50, offset: 0 }]);
    expect(s.tprop('routeQuery')).toBe('blocked');
  });

  it('lists the blocked dates, and blocks and unblocks them', async () => {
    const s = await setup();
    await s.show();
    expect(s.cells(0).slice(0, 3)).toEqual(['12/25/2026', 'Christmas', 'Whole day']);
    expect(s.cells(1).slice(0, 3)).toEqual(['12/31/2026', 'Gala', '8:00 PM–11:00 PM']);
    s.table().vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(BlockedDateFormModal).props()).toMatchObject({ open: true, day: '2026-10-15' });
    s.table().vm.$emit('action', { actionId: 'remove', row: blockedRow() });
    await flush();
    expect([s.removing().props('open'), s.removing().props('testid'), s.removing().props('message')]).toEqual([
      true,
      'reservation-availability-remove-blocked',
      '12/25/2026. Reservations are taken again.',
    ]);
    s.answer(200, { id: 'b1' });
    s.removing().vm.$emit('confirm');
    await flush();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/reservation/blocked_dates/delete', body: { id: 'b1' } });
  });

  it('a removal the server refuses says why in a toast, which leaves the list where it is', async () => {
    const s = await setup();
    await s.show();
    s.table().vm.$emit('action', { actionId: 'remove', row: blockedRow() });
    await flush();
    s.answer(409, { error: { code: 'reservation.blocked_date_gone', message: 'That blocked date no longer exists.' } });
    s.removing().vm.$emit('confirm');
    await flush();
    expect(toastError).toHaveBeenLastCalledWith('That blocked date no longer exists.');
    expect(s.removing().props('open')).toBe(false);
  });

  it('on a phone keeps the date, its reason and its hours', async () => {
    layOutPhone();
    const s = await setup();
    await s.show();
    expect(columnHeaders(s.table())).toEqual(['Date', 'Reason', 'Full day']);
  });

  it('names its «Add» for what it adds, so a screen reader tells it apart', async () => {
    const s = await setup();
    expect((s.tprop('labels') as { add: string }).add).toBe('Add blocked date');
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
    expect(s.cells(0).slice(0, 3)).toEqual(['25/12/2026', 'Christmas', 'Todo el día']);
  });
});
