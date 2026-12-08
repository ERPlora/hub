// The kitchen history hands its table the query it reads with (BASE-F138): «Download» writes every entry with the
// search, the action filtered and the order the list has set, never the page on screen, and each action in words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountKitchen } from '../__tests__/mount-kitchen';
import HistoryPage from './HistoryPage.vue';

describe('HistoryPage: the download of the list', () => {
  it('downloads the history searched, filtered and sorted as the list has it, with each action in words', async () => {
    const exportList = vi.fn(async () => undefined);
    const m = await mountKitchen(HistoryPage, { path: '/kitchen/history', provide: provideListTools({ exportList }) });
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:search', 'table 4');
    table.vm.$emit('filtersChange', { action: 'served' });
    await flush();

    expect(offeredListTools(m.wrapper)).toEqual(['download']);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'kitchen.log.list', params: { search: 'table 4', action: 'served', sort: '-created_at' } });
    const request = await downloadList(m.wrapper, 'xlsx');
    expect(exportList).toHaveBeenCalledWith(request);
    expect(request.columns.find((column) => column.key === 'action')?.options).toMatchObject({ served: 'Served' });
  });
});
