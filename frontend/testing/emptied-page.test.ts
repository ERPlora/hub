// The test every server-side list of the Hub runs for a page emptied elsewhere, run here over a stand-in list on the
// common table, whose DataTable steps back.
import { DataTable, useLiveList, useServerTable } from '@erplora/ui/components';
import type { SessionMe } from '@erplora/ui/shell';
import { afterEach, describe } from 'vitest';
import { defineComponent } from 'vue';

import { memoryRouter, mountInShell, overBase } from '../../base/frontend/__tests__/mount-in-shell';
import { itStepsBackFromAnEmptiedPage } from './emptied-page';

afterEach(() => {
  document.body.innerHTML = '';
});

const SESSION: SessionMe = { user: { id: 'u1', label: 'Ana' }, permissions: [], menu: [], apps: [], language: 'en' };

const ListScreen = defineComponent({
  components: { DataTable },
  setup() {
    const table = useServerTable({ sort: 'name' });
    const { data } = useLiveList('sale.department.list', () => table.query.value as never, () => table.windows.value);
    return { table, data, columns: [{ key: 'name', label: 'Name' }] };
  },
  template: `<DataTable server-side route-query testid="items" :rows="data?.rows ?? []" :total="data?.total ?? 0"
    :page="table.page.value" :page-size="table.pageSize.value" :columns="columns" @page-change="table.goToPage" />`,
});

describe('itStepsBackFromAnEmptiedPage, over a list that does it', () => {
  itStepsBackFromAnEmptiedPage({
    mount: (path) => mountInShell(ListScreen, { path }, { path: '/items', session: SESSION, messages: overBase({}, {}), router: memoryRouter() }),
    path: '/items',
    list: 'sale.department.list',
  });
});
