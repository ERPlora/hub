// The demo items' list hands its table the query it reads with (BASE-F138, REPORTS-F09): the table's «Download» and
// the pieces of its toolbar («Analyze») read every item with the search, the status and the order it has set, never
// the page on screen.
import { listQueryOf } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { setup } from '../__tests__/item-list';
import { flush } from '../__tests__/mount-demo';

describe('ItemListPage: the query of the list', () => {
  it('is the items with the search, the status and the order the list has set, never its page', async () => {
    const s = await setup();
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'demo.item.list', params: { sort: 'updated_at', dir: 'desc' } });
    s.table().vm.$emit('update:search', ' terr ');
    await s.filterBy('done');
    await flush();
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'demo.item.list', params: { search: 'terr', status: 'done', sort: 'updated_at', dir: 'desc' } });
  });
});
