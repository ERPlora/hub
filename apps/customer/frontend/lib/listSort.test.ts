import { describe, expect, it } from 'vitest';
import { effectScope } from 'vue';

import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { withDescending } from './listSort';

function table(sort: string) {
  return effectScope().run(() => useServerTable({ sort, sortForm: 'split' }))!;
}

describe('withDescending', () => {
  it('a list that starts newest first asks for its sort descending, and the table hears it so', () => {
    const list = table('-recorded_at');
    expect(withDescending(list.query.value)).toEqual({ sort: 'recorded_at', descending: true });
    expect(list.dir.value).toBe('desc');
  });

  it('the base params carry the search and sort, without limit nor offset', () => {
    const list = table('name');
    list.search.value = 'ana';
    expect(withDescending(list.query.value)).toEqual({ search: 'ana', sort: 'name', descending: false });
    list.setSort({ sort: 'email', dir: 'desc' });
    expect(withDescending(list.query.value)).toEqual({ search: 'ana', sort: 'email', descending: true });
  });
});
