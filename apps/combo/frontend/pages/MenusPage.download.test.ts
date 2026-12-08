// The menus' list hands its table the query it reads with (BASE-F138, REPORTS-F09): «Download» reads every menu with
// the search, the filters and the order the list has set, never its page, and writes how each is sold and whether it
// is on sale in the person's words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountCombo, page } from '../__tests__/mount-combo';
import MenusPage from './MenusPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountCombo(MenusPage, { path: '/combo/menus', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('combo.combo.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, exportList, table };
}

describe('MenusPage: the query of the list', () => {
  it('is the menus with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { supply_kind: 'goods', is_active: 'true' });
    s.table().vm.$emit('update:search', ' day ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'combo.combo.list',
      params: { supply_kind: 'goods', is_active: true, search: 'day', sort: 'sort_order', dir: 'asc' },
    });
  });

  it('downloads how each menu is sold and whether it is on sale in the person’s words', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request.columns).toEqual([
      { key: 'name', label: 'Name' },
      { key: 'price', label: 'Closed price' },
      { key: 'supply_kind', label: 'How it is sold', options: { service: 'Eat in', goods: 'Take away' } },
      { key: 'is_active', label: 'On sale', options: { true: 'Yes', false: 'No' } },
      { key: 'sort_order', label: 'Order' },
    ]);
  });
});
