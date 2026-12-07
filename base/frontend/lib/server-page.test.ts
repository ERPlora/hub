import { describe, expect, it } from 'vitest';

import { useServerPage } from './server-page';

describe('useServerPage', () => {
  it('starts on the first page, with its sort, its page size and one window of rows', () => {
    const list = useServerPage({ sort: 'created_at', dir: 'desc', pageSize: 15 });
    expect([list.page.value, list.sort.value, list.dir.value, list.pageSize.value]).toEqual([0, 'created_at', 'desc', 15]);
    expect(list.window.value).toEqual({ limit: 15, offset: 0 });
    expect([list.words.value, list.filters.value, list.filtered.value]).toEqual(['', {}, false]);
  });

  it('sorts ascending and pages by 50 unless told otherwise', () => {
    const list = useServerPage({ sort: 'name' });
    expect([list.dir.value, list.window.value]).toEqual(['asc', { limit: 50, offset: 0 }]);
  });

  it('a page of the pager moves the window and drops what a phone had grown', () => {
    const list = useServerPage({ sort: 'name', pageSize: 25 });
    list.loadMore();
    list.goToPage(2);
    expect(list.window.value).toEqual({ limit: 25, offset: 50 });
  });

  it('the end of the list on a phone grows the window from the first row, never past the server’s longest page', () => {
    const list = useServerPage({ sort: 'name', pageSize: 40 });
    list.loadMore();
    expect(list.window.value).toEqual({ limit: 80, offset: 0 });
    list.loadMore();
    expect(list.window.value).toEqual({ limit: 100, offset: 0 });
    const short = useServerPage({ sort: 'name', pageSize: 40, max: 60 });
    short.loadMore();
    expect([short.window.value, short.max]).toEqual([{ limit: 60, offset: 0 }, 60]);
  });

  it('a search, a filter, a sort or a page size starts again from the first page', () => {
    const list = useServerPage({ sort: 'name', pageSize: 10 });
    const moved = () => {
      list.goToPage(3);
      list.loadMore();
    };
    moved();
    list.search.value = '  ana ';
    expect([list.window.value, list.words.value, list.filtered.value]).toEqual([{ limit: 10, offset: 0 }, 'ana', true]);
    moved();
    list.setFilters({ status: 'open' });
    expect([list.window.value, list.filters.value]).toEqual([{ limit: 10, offset: 0 }, { status: 'open' }]);
    moved();
    list.setSort({ sort: 'total', dir: 'desc' });
    expect([list.window.value, list.sort.value, list.dir.value]).toEqual([{ limit: 10, offset: 0 }, 'total', 'desc']);
    moved();
    list.setPageSize(25);
    expect(list.window.value).toEqual({ limit: 25, offset: 0 });
  });

  it('only a search with words or a filter with a value narrows the list', () => {
    const list = useServerPage({ sort: 'name' });
    list.search.value = '   ';
    list.setFilters({ status: '' });
    expect(list.filtered.value).toBe(false);
    list.setFilters({ status: '', used: 'false' });
    expect(list.filtered.value).toBe(true);
  });
});
