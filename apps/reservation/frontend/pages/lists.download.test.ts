// The book of reservations and the waitlist hand their table the query they read with (BASE-F138): «Download» reads
// every row with the day, the search, the filters and the order the list has set, never the page on screen; a status,
// a yes or no and how it was booked come out in words, the table as it is read.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { flush, mountReservation, page } from '../__tests__/mount-reservation';
import { dayOut, settingsOut } from '../__tests__/rows';
import ReservationsPage from './ReservationsPage.vue';
import WaitlistPage from './WaitlistPage.vue';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-15T10:00:00Z'));
});
afterEach(() => vi.useRealTimers());

/** `screen` at `path` with the shell's «Download», its list `op` answered empty. */
async function setup(screen: Component, path: string, op: 'reservation.reservation.list' | 'reservation.waitlist.list') {
  const exportList = vi.fn(async () => {});
  const m = await mountReservation(screen, { path, provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('reservation.settings.get', settingsOut());
  if (op === 'reservation.reservation.list') await m.result('reservation.availability.day', dayOut());
  await m.result(op, page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, exportList };
}

describe('ReservationsPage: the query of the list', () => {
  it('offers to download the day’s book with the filters and the order it has set, its words for the file', async () => {
    const s = await setup(ReservationsPage, '/reservation/reservations', 'reservation.reservation.list');
    s.table().vm.$emit('filtersChange', { status: 'pending', party_size_from: '2' });
    await flush();

    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const params = { date_from: '2026-10-15', date_to: '2026-10-15', status: 'pending', party_size_from: 2, sort: 'starts_at' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'reservation.reservation.list', params });
    const request = await downloadList(s.wrapper, 'pdf');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: 'reservation.reservation.list', params, format: 'pdf' });
    const column = (label: string) => request.columns.find((each) => each.label === label);
    expect(column('Status')?.options).toMatchObject({ pending: 'Pending', seated: 'Seated' });
    expect([column('Table')?.key, column('Booked through')?.key]).toEqual(['table_label', 'source_label']);
  });

  it('a search looks through the whole book: so does its download', async () => {
    const s = await setup(ReservationsPage, '/reservation/reservations', 'reservation.reservation.list');
    s.table().vm.$emit('update:search', ' ana ');
    await flush();
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'reservation.reservation.list', params: { search: 'ana', sort: 'starts_at' } });
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual([]);
  });

  it('says the day of the book, picked above the table', async () => {
    const s = await setup(ReservationsPage, '/reservation/reservations', 'reservation.reservation.list');
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Date: Oct 15, 2026']);
  });
});

describe('WaitlistPage: the query of the list', () => {
  it('offers to download the waitlist with the search, the filters and the order it has set, never its page', async () => {
    const s = await setup(WaitlistPage, '/reservation/waitlist', 'reservation.waitlist.list');
    s.table().vm.$emit('filtersChange', { date: '2026-10-16', is_contacted: 'false' });
    s.table().vm.$emit('update:search', 'luis');
    await flush();

    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const params = { date_from: '2026-10-16', date_to: '2026-10-16', is_contacted: false, search: 'luis', sort: 'position' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'reservation.waitlist.list', params });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(request).toMatchObject({ operation: 'reservation.waitlist.list', params, format: 'xlsx' });
    expect(request.columns.find((column) => column.key === 'is_contacted')?.options).toEqual({ true: 'Yes', false: 'No' });
  });
});
