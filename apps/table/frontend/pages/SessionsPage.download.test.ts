// The checks' list hands its table the query it reads with (BASE-F138): «Download» writes every check of the tab with
// the search, the filters and the order the list has set, never the page on screen, and the status as the screen says it.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { flush, mountTable } from '../__tests__/mount-table';
import SessionsPage from './SessionsPage.vue';

describe('SessionsPage: the download of the list', () => {
  it('downloads the checks of the tab searched, filtered and sorted as the list has them', async () => {
    const exportList = vi.fn(async () => undefined);
    const m = await mountTable(SessionsPage, { path: '/table/sessions', provide: provideListTools({ exportList }) });
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:search', '4');
    table.vm.$emit('filtersChange', { zone_id: 'z1' });
    await flush();

    expect(offeredListTools(m.wrapper)).toEqual(['download']);
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'table.session.list', params: { status: 'open', zone_id: 'z1', search: '4', sort: '-opened_at' } });
    const request = await downloadList(m.wrapper, 'pdf');
    expect(exportList).toHaveBeenCalledWith(request);
    expect(request.columns.find((column) => column.label === 'Status')?.key).toBe('status_label');
  });

  it('says the status of the tab by its name, once, also where the table filters by it', async () => {
    const provide = provideListTools({ exportList: vi.fn(async () => undefined) });
    const open = await mountTable(SessionsPage, { path: '/table/sessions', provide });
    await open.live();
    expect(filtersSaid(await downloadList(open.wrapper, 'pdf'))).toEqual(['Status: Open']);
    const all = await mountTable(SessionsPage, { path: '/table/sessions?view=all', provide });
    await all.live();
    expect(filtersSaid(await downloadList(all.wrapper, 'pdf'))).toEqual([]);
    all.wrapper.findComponent(DataTable as unknown as Component).vm.$emit('filtersChange', { status: 'merged' });
    await flush();
    expect(filtersSaid(await downloadList(all.wrapper, 'pdf'))).toEqual(['Status: Merged']);
  });
});
