// The tables' list hands its table the query it reads with (BASE-F138): «Download» writes every table with the search,
// the filters and the order the list has set, never the page on screen, and its status in words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountTable } from '../__tests__/mount-table';
import TablesPage from './TablesPage.vue';

describe('TablesPage: the download of the list', () => {
  it('downloads the tables searched, filtered and sorted as the list has them, with their status in words', async () => {
    const exportList = vi.fn(async () => undefined);
    const m = await mountTable(TablesPage, { path: '/table/tables', provide: provideListTools({ exportList }) });
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:search', 'window');
    table.vm.$emit('filtersChange', { status: 'occupied', zone_id: 'z2', capacity_from: '4' });
    await flush();

    expect(offeredListTools(m.wrapper)).toEqual(['download']);
    expect(listQueryOf(m.wrapper)).toEqual({
      operation: 'table.table.list',
      params: { search: 'window', status: 'occupied', zone_id: 'z2', capacity_min: 4, sort: 'number' },
    });
    const request = await downloadList(m.wrapper, 'csv');
    expect(exportList).toHaveBeenCalledWith(request);
    // The status as the list shows it: a table out of the service view is written «Inactive», not «Available».
    expect(request.columns.find((column) => column.label === 'Status')).toMatchObject({
      key: 'shown_status',
      options: { available: 'Available', occupied: 'Occupied', inactive: 'Inactive' },
    });
  });
});
