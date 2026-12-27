// The tax categories' list hands its table the query it reads with (BASE-F138, REPORTS-F09): «Download» reads every
// category with the search, the filters and the order the list has set, never its page, and writes its origin in the
// person's words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountTax, page, saidWithStatus } from '../__tests__/mount-tax';
import CategoriesPage from './CategoriesPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountTax(CategoriesPage, { provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('tax.category.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, exportList, table };
}

describe('CategoriesPage: the query of the list', () => {
  it('is the categories with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('update:filters', { is_system: 'false', key: 'own' });
    s.table().vm.$emit('update:search', ' wine ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'tax.category.list',
      params: { is_system: false, key: 'own', search: 'wine', sort: 'key', dir: 'asc' },
    });
  });

  it('says the status picked beside the table by its name', async () => {
    expect(await saidWithStatus(await setup(), 'tax-categories-status', 'inactive')).toEqual(['Status: Deactivated']);
  });

  it('downloads the origin of each category in the person’s words', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'csv');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request.columns.find((column) => column.key === 'is_system')).toEqual({
      key: 'is_system',
      label: 'Origin',
      options: { true: 'System', false: 'Custom' },
    });
  });

  it('downloads the rate of each category as its list says it: the qualification of one that charges no tax (hub#4939)', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(request.columns.find((column) => column.label === 'Rate today')).toEqual({ key: 'rate_label', label: 'Rate today' });
  });
});
