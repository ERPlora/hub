// Availability › Blocked dates (RESERVATION-F02): Date, Reason and Hours (the whole day or from–to), with «Add blocked
// date» and «Remove» (asks first) for whoever may change them.
import { ConfirmDialog, type DataTableColumn } from '@erplora/ui/components';
import { columnHeaders } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { layOutPhone } from '../../../../frontend/testing/table-box';
import { itActsLikeAnAvailabilityList, tableOf } from '../__tests__/availability-views';
import { flush, type MountOptions, mountReservation, page } from '../__tests__/mount-reservation';
import { blockedRow } from '../__tests__/rows';
import type { BlockedDateOut } from '../../../../frontend/generated/operation-types/reservation';
import BlockedDateFormModal from './BlockedDateFormModal.vue';
import BlockedDatesTable from './BlockedDatesTable.vue';

const OP = 'reservation.blocked_date.list';
const TESTID = 'reservation-availability-blocked';
const GALA = blockedRow({ id: 'b2', date: '2026-12-31', reason: 'Gala', is_full_day: false, blocked_from: '20:00:00', blocked_until: '23:00:00' });

async function setup(options: MountOptions = {}) {
  const m = await mountReservation(BlockedDatesTable, { path: '/reservation/availability?view=blocked', props: { day: '2026-10-15' }, ...options });
  await m.live();
  const show = () => m.result(OP, page([blockedRow(), GALA]));
  const unblocking = () => m.wrapper.findComponent(ConfirmDialog);
  return { ...m, ...tableOf(m, TESTID), show, unblocking };
}

describe('BlockedDatesTable', () => {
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
    expect([s.unblocking().props('open'), s.unblocking().props('testid'), s.unblocking().props('message')]).toEqual([
      true,
      'reservation-availability-remove-blocked',
      '12/25/2026. Reservations are taken again.',
    ]);
    s.answer(200, { id: 'b1' });
    s.unblocking().vm.$emit('confirm');
    await flush();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/reservation/blocked_dates/delete', body: { id: 'b1' } });
    expect(s.unblocking().props('open')).toBe(false);
  });

  it('on a phone keeps the date, its reason and its hours', async () => {
    layOutPhone();
    const s = await setup();
    await s.show();
    expect(columnHeaders(s.table())).toEqual(['Date', 'Reason', 'Hours']);
  });

  it('filters the hours by whole day or some hours, the two things its cells say', async () => {
    const s = await setup();
    await s.show();
    const hours = (s.tprop('columns') as DataTableColumn<BlockedDateOut>[]).find((column) => column.key === 'is_full_day');
    expect(hours?.filter).toEqual({
      type: 'select',
      options: [
        { value: 'true', label: 'Whole day' },
        { value: 'false', label: 'Some hours' },
      ],
    });
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show();
    expect(s.cells(0).slice(0, 3)).toEqual(['25/12/2026', 'Christmas', 'Todo el día']);
    expect(columnHeaders(s.table())).toEqual(['Fecha', 'Motivo', 'Horas']);
    const hours = (s.tprop('columns') as DataTableColumn<BlockedDateOut>[]).find((column) => column.key === 'is_full_day');
    expect(hours?.filter).toMatchObject({ options: [{ label: 'Todo el día' }, { label: 'Unas horas' }] });
  });

  itActsLikeAnAvailabilityList(setup, {
    op: OP,
    testid: TESTID,
    add: 'Add blocked date',
    filter: { is_full_day: 'true' },
    empty: 'No blocked dates.',
    noMatches: 'No blocked date matches the filters.',
  });
});
