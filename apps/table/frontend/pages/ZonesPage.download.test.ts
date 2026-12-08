// The zones' list hands its table the query it reads with (BASE-F138): «Download» writes every zone with the search,
// the filters and the order the list has set, never the page on screen, and its status and colour in words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountTable } from '../__tests__/mount-table';
import ZonesPage from './ZonesPage.vue';

describe('ZonesPage: the download of the list', () => {
  it('downloads the zones searched, filtered and sorted as the list has them, with their status in words', async () => {
    const exportList = vi.fn(async () => undefined);
    const m = await mountTable(ZonesPage, { path: '/table/zones', provide: provideListTools({ exportList }) });
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:search', ' ter ');
    table.vm.$emit('filtersChange', { is_active: 'false' });
    table.vm.$emit('sortChange', { sort: 'name', dir: 'desc' });
    await flush();

    expect(offeredListTools(m.wrapper)).toEqual(['download']);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'table.zone.list', params: { search: 'ter', is_active: false, sort: '-name' } });
    const request = await downloadList(m.wrapper, 'xlsx');
    expect(exportList).toHaveBeenCalledWith(request);
    expect(request.columns.find((column) => column.key === 'is_active')).toEqual({
      key: 'is_active',
      label: 'Status',
      options: { true: 'Active', false: 'Inactive' },
    });
    expect(request.columns.find((column) => column.key === 'color')?.options).toMatchObject({ success: 'Green' });
  });
});
