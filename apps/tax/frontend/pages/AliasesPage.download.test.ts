// The aliases' list hands its table the query it reads with (BASE-F138, REPORTS-F09): «Download» reads every alias with
// the search, the filters and the order the list has set, never its page; the file names each category, as the list
// does, and writes its source in the person's words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { flush, mountTax, page } from '../__tests__/mount-tax';
import AliasesPage from './AliasesPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountTax(AliasesPage, { path: '/tax/aliases', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('tax.alias.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, exportList, table };
}

describe('AliasesPage: the query of the list', () => {
  it('is the aliases with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('update:filters', { source: 'learned', tax_category_key: 'restaurant.food' });
    s.table().vm.$emit('update:search', ' menu ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'tax.alias.list',
      params: { source: 'learned', tax_category_key: 'restaurant.food', search: 'menu', sort: 'alias', dir: 'asc' },
    });
  });

  it('names the category a link or a reload brings, which nobody searched for', async () => {
    const s = await setup();
    s.net.onApi(() => Response.json({ key: 'restaurant.food', name: 'Food', display_name: 'Comida' }));
    s.table().vm.$emit('update:filters', { tax_category_key: 'restaurant.food' });
    await flush();
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Category: Comida (restaurant.food)']);
  });

  it('downloads the name of each category, as the list shows it, and the source of each alias in the person’s words', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request.columns.find((column) => column.label === 'Category')).toEqual({ key: 'tax_category_name', label: 'Category' });
    expect(request.columns.find((column) => column.key === 'source')?.options).toEqual({ shipped: 'Shipped', learned: 'Learned' });
  });
});
