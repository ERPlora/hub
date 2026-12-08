// The modifier groups' list hands its table the query it reads with (BASE-F138, REPORTS-F09): «Download» reads every
// group with the search, the filters and the order the list has set, never its page, and writes whether each one must
// be chosen in the person's words.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountModifier, page } from '../__tests__/mount-modifier';
import GroupsPage from './GroupsPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountModifier(GroupsPage, { path: '/modifier/groups', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('modifier.group.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, exportList, table };
}

describe('GroupsPage: the query of the list', () => {
  it('is the groups with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { name: 'sa', required: 'false' });
    s.table().vm.$emit('update:search', ' sauce ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'modifier.group.list',
      params: { name: 'sa', required: false, search: 'sauce', sort: 'sort_order' },
    });
  });

  it('downloads whether each group must be chosen in the person’s words, for the column of its rule', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'csv');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request.columns.find((column) => column.label === 'Choice')).toEqual({
      key: 'is_required',
      label: 'Choice',
      options: { true: 'Required', false: 'Optional' },
    });
  });
});
