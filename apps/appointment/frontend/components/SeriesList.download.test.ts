// The repeating appointments hand their table the query they read with (BASE-F138): «Download» reads every series with
// the search, the filters («Repeats» and «Active») and the order the list has set, never the page on screen; how it
// repeats and whether it is active come out in words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { mountAppointment, page, settle } from '../__tests__/mount-appointment';
import SeriesList from './SeriesList.vue';

const OP = 'appointment.recurring.list';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountAppointment(SeriesList, {
    props: { canAdd: true, canChange: true, businessToday: '2026-10-14' },
    provide: provideListTools({ exportList }),
  });
  await m.live();
  await m.result(OP, page([], 0, 50));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, exportList };
}

describe('SeriesList: the query of the list', () => {
  it('filters by how a series repeats and whether it is active, on the server', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { frequency: 'weekly', is_active: 'false' });
    await settle();
    expect(s.params(OP).at(-1)).toEqual({ frequency: 'weekly', is_active: false, sort: 'customer_name', limit: 50, offset: 0 });
  });

  it('offers to download the series with the search, the filters and the order it has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { frequency: 'monthly', is_active: 'true' });
    s.table().vm.$emit('sortChange', { sort: 'start_date', dir: 'desc' });
    s.table().vm.$emit('update:search', ' lucía ');
    await settle();

    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const params = { frequency: 'monthly', is_active: true, search: 'lucía', sort: '-start_date' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: OP, params });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: OP, params, format: 'xlsx' });
    const options = (key: string) => request.columns.find((column) => column.key === key)?.options;
    expect([options('frequency'), options('is_active')]).toEqual([
      { daily: 'Every day', weekly: 'Every week', biweekly: 'Every two weeks', monthly: 'Every month' },
      { true: 'Yes', false: 'No' },
    ]);
  });

  // «Repeats» paints «Every week · Monday · 11:00»: the file says the day and the hour in columns of their own.
  it('downloads the day of the week and the hour a series repeats at beside how it repeats', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(request.columns.map((column) => [column.key, column.label])).toEqual([
      ['customer_name', 'Customer'],
      ['service_names', 'Service'],
      ['staff_name', 'Professional'],
      ['frequency', 'Repeats'],
      ['day_of_week', 'Day of the week'],
      ['time', 'Time'],
      ['start_date', 'Starts'],
      ['ends', 'Ends'],
      ['is_active', 'Active'],
    ]);
    expect(request.columns.find((column) => column.key === 'day_of_week')?.options).toEqual({
      0: 'Monday',
      1: 'Tuesday',
      2: 'Wednesday',
      3: 'Thursday',
      4: 'Friday',
      5: 'Saturday',
      6: 'Sunday',
    });
  });
});
