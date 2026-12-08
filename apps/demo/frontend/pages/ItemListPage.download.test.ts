// The demo items' list hands its table the query it reads with (BASE-F138): «Download» reads the whole list with the
// search, the status filter and the order it has set, never the page on screen, and writes the status in words.
import { listQueryOf } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { row, setup } from '../__tests__/item-list';
import { flush } from '../__tests__/mount-demo';

const PAGE = { rows: [row('i1', 'Table 4', { status: 'open', lineCount: 2 })], total: 1, limit: 50, offset: 0 };

describe('ItemListPage: the query of the list', () => {
  it('is the items with the search, the status and the order the list has set, never its page', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'demo.item.list', params: { sort: 'updated_at', dir: 'desc' } });
    await s.filterBy('done');
    s.table().vm.$emit('update:search', ' terr ');
    s.table().vm.$emit('sortChange', { sort: 'name', dir: 'asc' });
    await flush();
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'demo.item.list',
      params: { search: 'terr', status: 'done', sort: 'name', dir: 'asc' },
    });
  });

  it('downloads the status as the list says it', async () => {
    const s = await setup();
    await s.show(PAGE);
    const status = s.prop<{ key: string; filter?: { options?: { value: string; label: string }[] } }[]>('columns').find((c) => c.key === 'status');
    expect(status?.filter?.options).toEqual([
      { value: 'open', label: 'Open' },
      { value: 'done', label: 'Done' },
    ]);
  });
});
