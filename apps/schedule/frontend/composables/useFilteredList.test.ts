// `useFilteredList`: a list of the special days screen read live behind a server-side table, with its funnel's filters
// as the query takes them, its search and its order: the same query «Download» and «Analyze» read. A filter starts the
// list again from its first page.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import type { DataTableFilters } from '@erplora/ui/components';

import { errorFrame, flush, mountSchedule } from '../__tests__/mount-schedule';
import { useFilteredList } from './useFilteredList';

const OP = 'schedule.override.list';

let captured: ReturnType<typeof useFilteredList<typeof OP>> | undefined;

/** The status filter as the query takes it: a yes/no. */
const filterParams = ({ is_closed: closed, ...rest }: DataTableFilters) => ({ ...rest, ...(closed ? { is_closed: closed === 'true' } : {}) });

const Host = defineComponent({
  setup() {
    captured = useFilteredList(OP, { sort: 'start_date', filterParams });
    return () => h('div');
  },
});

async function setup() {
  const m = await mountSchedule(Host);
  await m.live();
  return { ...m, list: captured! };
}

describe('useFilteredList', () => {
  it('reads the list with the filters as the query takes them, the search and the order, which is its query', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'start_date', dir: 'asc', limit: 50, offset: 0 }]);
    s.list.table.goToPage(2);
    s.list.filters.value = { reason: 'sum', is_closed: 'true' };
    s.list.table.search.value = ' summer ';
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ reason: 'sum', is_closed: true, search: 'summer', sort: 'start_date', dir: 'asc', limit: 50, offset: 0 }]);
    expect(s.list.query.value).toEqual({ reason: 'sum', is_closed: true, search: 'summer', sort: 'start_date', dir: 'asc' });
  });

  it('a failure of the list is said on the table, one that blocks the page is not', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP, { offset: 0 }), 'schedule.boom'));
    await flush();
    expect([s.list.blocked.value, s.list.tableError.value]).toEqual([null, 'msg schedule.boom']);
  });
});
