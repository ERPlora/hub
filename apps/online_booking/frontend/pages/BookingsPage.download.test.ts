// The online bookings hand their table the query they read with (BASE-F138): «Download» reads every booking with the
// search, the filters and the order the list has set, never the page on screen, the status in words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountOnlineBooking, page } from '../__tests__/mount-online-booking';
import BookingsPage from './BookingsPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountOnlineBooking(BookingsPage, { path: '/online_booking/bookings', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('online_booking.booking.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, exportList };
}

describe('BookingsPage: the query of the list', () => {
  it('offers to download the bookings with the search, the filters and the order it has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { status: 'pending', date: '2026-10-19', staff_name: 'Ana' });
    s.table().vm.$emit('update:search', ' lucia ');
    await flush();

    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const params = { staff_name: 'Ana', date_from: '2026-10-19', date_to: '2026-10-19', status: 'pending', search: 'lucia', sort: 'booked_at', dir: 'desc' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'online_booking.booking.list', params });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: 'online_booking.booking.list', params, format: 'xlsx' });
    expect(request.columns.find((column) => column.key === 'status')?.options).toMatchObject({ pending: 'Pending', confirmed: 'Confirmed' });
    // As the list says them: the day alone under «Date» and the customer's phone in its own column (hub#4939).
    const column = (label: string) => request.columns.find((each) => each.label === label);
    expect([column('Date')?.key, column('Phone')?.key]).toEqual(['date', 'customer_phone']);
  });
});
