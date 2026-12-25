// The working days hand their table the query they read with (BASE-F138, ATTENDANCE-F10): «Download» reads every
// day of the month with the person, the status, the search and the order the list has set, never the page on screen;
// its CSV is the one Attendance writes for the labour inspection, so the page has no export button of its own.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { flush, mountAttendance, page } from '../__tests__/mount-attendance';
import RecordsPage from './RecordsPage.vue';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-06T08:30:00Z'));
});
afterEach(() => vi.useRealTimers());

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountAttendance(RecordsPage, { path: '/attendance/records', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('base.business.get', { timezone: 'Europe/Madrid' });
  await m.result('attendance.record.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, exportList };
}

describe('RecordsPage: the query of the list', () => {
  it('offers to download the month with the person, the status, the search and the order it has set', async () => {
    const s = await setup();
    // Each pick reaches the address before the next one: nobody filters, picks a person and types in the same instant.
    s.table().vm.$emit('filtersChange', { status: 'needs_review' });
    await flush();
    s.wrapper.findComponent({ name: 'Combo' }).vm.$emit('update:modelValue', { id: 'm7', label: 'Carlos Gil' });
    await flush();
    s.table().vm.$emit('update:search', ' bea ');
    await flush();

    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const params = { date_from: '2026-10-01', date_to: '2026-10-31', member_id: 'm7', status: 'needs_review', search: 'bea', sort: '-clock_in_at' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'attendance.record.list', params });
    const request = await downloadList(s.wrapper, 'csv');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: 'attendance.record.list', params, format: 'csv' });
    expect(request.columns.find((column) => column.key === 'status')?.options).toEqual({ open: 'Open', closed: 'Closed', needs_review: 'Needs review' });
  });

  it('says the person by their name and the days of the month, both picked beside the table, after its own filters', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { status: 'needs_review' });
    await flush();
    s.wrapper.findComponent({ name: 'Combo' }).vm.$emit('update:modelValue', { id: 'm7', label: 'Carlos Gil' });
    await flush();
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Status: Needs review', 'Person: Carlos Gil', 'Date: Oct 1 – 31, 2026']);
  });

  it('downloads the worked time, the breaks and the location from the fields that say them as the list does', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'xlsx');
    const keys = Object.fromEntries(request.columns.map((column) => [column.label, column.key]));
    expect(keys).toMatchObject({ 'Breaks (min)': 'break_minutes', Worked: 'worked_time', Location: 'location' });
  });

  it('has no export button of its own: the CSV is the table’s', async () => {
    const s = await setup();
    expect(s.wrapper.find('[data-testid="attendance-export-csv"]').exists()).toBe(false);
  });
});
