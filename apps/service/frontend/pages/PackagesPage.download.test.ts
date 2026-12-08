// The packages' list hands its table the query it reads with (BASE-F138, REPORTS-F09): «Download» reads every package
// with the search, the filters and the order the list has set, never its page, and writes its status in the person's
// words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountService, page } from '../__tests__/mount-service';
import PackagesPage from './PackagesPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountService(PackagesPage, { path: '/service/packages', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('service.package.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, exportList, table };
}

describe('PackagesPage: the query of the list', () => {
  it('is the packages with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { status: 'archived', name: 'bono' });
    s.table().vm.$emit('update:search', ' color ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'service.package.list',
      params: { status: 'archived', name: 'bono', search: 'color', sort: 'sort_order' },
    });
  });

  it('downloads the status of each package in the person’s words', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request.columns.find((column) => column.key === 'status')).toEqual({
      key: 'status',
      label: 'Status',
      options: { active: 'Active', archived: 'Archived', deleted: 'Deleted' },
    });
  });
});
