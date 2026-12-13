// The price lists' table hands its query to «Download» (BASE-F138, REPORTS-F09): every list with the search, the
// filters and the order it has set, never its page, in a file named after the screen it is on (the table has no
// title of its own).
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { business } from '../__tests__/fixtures';
import { flush, mountPricing, page } from '../__tests__/mount-pricing';
import PriceListsTable from './PriceListsTable.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountPricing(PriceListsTable, { provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('pricing.price_list.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, exportList, table };
}

describe('PriceListsTable: the query of the list', () => {
  it('is the price lists with the search, the filters and the order the table has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { tax_basis: 'included', status: 'active' });
    s.table().vm.$emit('update:search', ' vip ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'pricing.price_list.list',
      params: { tax_basis: 'included', status: 'active', search: 'vip', sort: 'name', dir: 'asc' },
    });
  });

  it('downloads under the screen’s name, with whether each list is active in the words of the screen', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'pdf');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request.title).toBe('');
    // Its yes or no: the status the screen paints is no field of the list.
    expect(request.columns.find((c) => c.label === 'Status')).toMatchObject({
      key: 'is_active',
      options: { true: 'Active', false: 'Inactive' },
    });
  });
});
