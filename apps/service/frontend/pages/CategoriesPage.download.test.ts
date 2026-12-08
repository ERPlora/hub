// The service categories' list hands its table the query it reads with (BASE-F138, REPORTS-F09): «Download» reads
// every category with the search and the order the list has set, never its page.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountService, page } from '../__tests__/mount-service';
import CategoriesPage from './CategoriesPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountService(CategoriesPage, { path: '/service/categories', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('service.category.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, exportList, table };
}

describe('CategoriesPage: the query of the list', () => {
  it('is the categories with the search and the order the list has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', ' hair ');
    s.table().vm.$emit('sortChange', { sort: 'name', dir: 'desc' });
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'service.category.list', params: { search: 'hair', sort: '-name' } });
  });

  it('downloads its columns with their headers', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'pdf');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request.columns).toEqual([
      { key: 'name', label: 'Name' },
      { key: 'parent_name', label: 'Parent category' },
      { key: 'sort_order', label: 'Order' },
      { key: 'service_count', label: 'Services' },
    ]);
  });
});
