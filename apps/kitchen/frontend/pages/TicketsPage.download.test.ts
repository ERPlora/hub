// The kitchen tickets hand their table the query they are read with (BASE-F138): «Download» writes every ticket with the
// search, the filters and the order the list has set, never the page on screen, and its status, type and priority in words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountKitchen } from '../__tests__/mount-kitchen';
import TicketsPage from './TicketsPage.vue';

describe('TicketsPage: the download of the list', () => {
  it('downloads the tickets searched, filtered and sorted as the list has them, with their status in words', async () => {
    const exportList = vi.fn(async () => undefined);
    const m = await mountKitchen(TicketsPage, { path: '/kitchen/tickets', provide: provideListTools({ exportList }) });
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:search', 'table');
    table.vm.$emit('filtersChange', { status: 'ready', priority: 'rush' });
    await flush();

    expect(offeredListTools(m.wrapper)).toEqual(['download']);
    expect(listQueryOf(m.wrapper)).toEqual({
      operation: 'kitchen.ticket.list',
      params: { search: 'table', sort: '-received_at', status: 'ready', priority: 'rush' },
    });
    const request = await downloadList(m.wrapper, 'csv');
    expect(exportList).toHaveBeenCalledWith(request);
    const options = (key: string) => request.columns.find((column) => column.key === key)?.options;
    expect([options('status'), options('order_type'), options('priority')].every(Boolean)).toBe(true);
    expect(options('status')).toMatchObject({ ready: 'Ready' });
  });
});
