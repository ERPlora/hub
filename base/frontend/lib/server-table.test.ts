import { describe, expect, expectTypeOf, it } from 'vitest';
import { effectScope, nextTick, shallowRef } from 'vue';

import { tablePaging, useServerTable, useTablePages, windowsOf } from './server-table';

function setup(options: Parameters<typeof useServerTable>[0] = { sort: 'name' }) {
  const scope = effectScope();
  const table = scope.run(() => useServerTable(options))!;
  return { table, scope };
}

describe('useServerTable', () => {
  it('starts on the first page of 50, sorted as asked, with no search', () => {
    const { table } = setup({ sort: 'name' });
    expect(table.params.value).toEqual({ sort: 'name', limit: 50, offset: 0 });
    expect([table.sort.value, table.dir.value, table.page.value, table.filtered.value]).toEqual(['name', 'asc', 0, false]);
  });

  it('types the sort of its query as the list read takes it, and refuses a first sort the read does not take', () => {
    type Sort = 'name' | '-name' | 'price' | '-price';
    const scope = effectScope();
    const typed = scope.run(() => useServerTable<Sort>({ sort: '-price' }))!;
    expectTypeOf(typed.query.value.sort).toEqualTypeOf<Sort>();
    expect(typed.query.value).toEqual({ sort: '-price' });
    // @ts-expect-error «stock» is not a sort of this list read
    scope.run(() => useServerTable<Sort>({ sort: 'stock' }));
    const untyped = scope.run(() => useServerTable({ sort: 'name' }))!;
    expectTypeOf(untyped.query.value.sort).toEqualTypeOf<string>();
  });

  it('takes the first page size it is given', () => {
    const { table } = setup({ sort: 'name', pageSize: 25 });
    expect(table.params.value).toEqual({ sort: 'name', limit: 25, offset: 0 });
  });

  it('reads a descending first sort from its «-»', () => {
    const { table } = setup({ sort: '-start_date' });
    expect([table.sort.value, table.dir.value]).toEqual(['start_date', 'desc']);
    expect(table.params.value.sort).toBe('-start_date');
  });

  it('sends a descending sort with a leading «-», and goes back to the first page', () => {
    const { table } = setup();
    table.goToPage(2);
    table.setSort({ sort: 'email', dir: 'desc' });
    expect(table.params.value).toEqual({ sort: '-email', limit: 50, offset: 0 });
    table.setSort({ sort: 'email', dir: 'asc' });
    expect(table.params.value.sort).toBe('email');
  });

  it('sends the column and its direction apart to a list read that takes them so', () => {
    const { table } = setup({ sort: '-booked_at', sortForm: 'split' });
    expect([table.sort.value, table.dir.value]).toEqual(['booked_at', 'desc']);
    expect(table.params.value).toEqual({ sort: 'booked_at', dir: 'desc', limit: 50, offset: 0 });
    table.goToPage(1);
    table.search.value = 'ana';
    table.setSort({ sort: 'name', dir: 'asc' });
    expect(table.params.value).toEqual({ search: 'ana', sort: 'name', dir: 'asc', limit: 50, offset: 0 });
    expect(table.query.value).toEqual({ search: 'ana', sort: 'name', dir: 'asc' });
  });

  it('cuts the search to the longest the list read takes; with no such limit it sends it whole', () => {
    const cut = setup({ sort: 'name', maxSearch: 120 }).table;
    cut.search.value = ` ${'x'.repeat(200)} `;
    expect(cut.params.value.search).toBe('x'.repeat(120));
    expect(cut.query.value.search).toBe('x'.repeat(120));
    const whole = setup({ sort: 'name' }).table;
    whole.search.value = 'x'.repeat(200);
    expect(whole.params.value.search).toBe('x'.repeat(200));
  });

  it('pages on the server; a new page size goes back to the first page', () => {
    const { table } = setup();
    table.goToPage(2);
    expect(table.params.value).toMatchObject({ limit: 50, offset: 100 });
    table.setPageSize(25);
    expect(table.params.value).toMatchObject({ limit: 25, offset: 0 });
  });

  it('searches the trimmed text from the first page; blank is no search', () => {
    const { table } = setup();
    table.goToPage(3);
    table.search.value = '  ana ';
    expect(table.search.value).toBe('  ana ');
    expect(table.params.value).toEqual({ search: 'ana', sort: 'name', limit: 50, offset: 0 });
    expect(table.filtered.value).toBe(true);
    table.search.value = '   ';
    expect(JSON.parse(JSON.stringify(table.params.value))).not.toHaveProperty('search');
    expect(table.filtered.value).toBe(false);
  });

  it('on a phone, «Load more» grows the rows from the first one, in windows of at most 100 (the server’s cap)', () => {
    const { table } = setup();
    expect(table.windows.value).toEqual([{ limit: 50, offset: 0 }]);
    table.loadMore();
    expect(table.windows.value).toEqual([{ limit: 100, offset: 0 }]);
    table.loadMore();
    expect(table.windows.value).toEqual([
      { limit: 100, offset: 0 },
      { limit: 50, offset: 100 },
    ]);
    table.loadMore();
    table.loadMore();
    expect(table.windows.value).toEqual([
      { limit: 100, offset: 0 },
      { limit: 100, offset: 100 },
      { limit: 50, offset: 200 },
    ]);
    table.goToPage(0);
    expect(table.windows.value).toEqual([{ limit: 50, offset: 0 }]);
  });

  it('grows from the first row of the page it is on', () => {
    const { table } = setup();
    table.goToPage(1);
    table.loadMore();
    table.loadMore();
    expect(table.windows.value).toEqual([
      { limit: 100, offset: 50 },
      { limit: 50, offset: 150 },
    ]);
  });

  it('never asks for more than 100 rows at once, whatever the page size and the «Load more»', () => {
    const { table } = setup();
    table.setPageSize(100);
    for (let i = 0; i < 6; i++) {
      table.loadMore();
      expect(table.params.value.limit).toBeLessThanOrEqual(100);
      for (const window of table.windows.value) expect(window.limit).toBeLessThanOrEqual(100);
    }
    expect(table.windows.value.reduce((sum, w) => sum + w.limit, 0)).toBe(700);
  });

  it('the query without the window: what every window shares (search and sort)', () => {
    const { table } = setup();
    table.search.value = 'ana';
    table.goToPage(2);
    expect(table.query.value).toEqual({ search: 'ana', sort: 'name' });
    expect(table.windows.value).toEqual([{ limit: 50, offset: 100 }]);
  });

  it('restart: the page’s filters narrow the rows and start from the first page', () => {
    const { table } = setup();
    table.goToPage(1);
    table.loadMore();
    table.restart({ narrowed: true });
    expect([table.page.value, table.filtered.value]).toEqual([0, true]);
    expect(table.windows.value).toEqual([{ limit: 50, offset: 0 }]);
    table.restart({ narrowed: false });
    expect(table.filtered.value).toBe(false);
  });

  it('a page emptied by changes elsewhere steps back to the last page that has rows', async () => {
    const { table } = setup();
    const result = shallowRef<{ rows: unknown[]; total: number; offset: number } | undefined>(undefined);
    table.followResult(result);
    table.goToPage(2);
    result.value = { rows: [], total: 60, offset: 100 };
    await nextTick();
    expect(table.page.value).toBe(1);
  });

  it('a page that still has rows, or an empty list, stays where it is', async () => {
    const { table } = setup();
    const result = shallowRef<{ rows: unknown[]; total: number; offset: number } | undefined>(undefined);
    table.followResult(result);
    table.goToPage(2);
    result.value = { rows: [{}], total: 120, offset: 100 };
    await nextTick();
    result.value = { rows: [], total: 0, offset: 0 };
    await nextTick();
    expect(table.page.value).toBe(2);
  });
});

// A page with filters of its own outside the table's search (Sales: the period, the status, the total) hands them over:
// they go first in the query, so with every window, a change of what they say starts again from the first page, and
// the page says whether they narrow the rows (the empty state then says «No results», not «Nothing yet»).
describe('useServerTable: the page’s own filters', () => {
  function withFilters() {
    const filters = shallowRef<object>({ date_from: '2026-10-14' });
    const narrowed = shallowRef(false);
    const options = { sort: '-created_at', sortForm: 'split' as const, filters: () => filters.value, narrowed: () => narrowed.value };
    const { table } = setup(options);
    return { table, filters, narrowed };
  }

  it('travel in the query, before its search and sort, and so with every window', () => {
    const { table } = withFilters();
    table.search.value = '0007';
    expect(table.query.value).toEqual({ date_from: '2026-10-14', search: '0007', sort: 'created_at', dir: 'desc' });
    expect(table.params.value).toEqual({ date_from: '2026-10-14', search: '0007', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
    const signed = setup({ sort: '-created_at', filters: () => ({ status: 'open' }) }).table;
    expect(signed.query.value).toEqual({ status: 'open', sort: '-created_at' });
  });

  it('a change of what they say starts again from the first page, in one window; the same filters anew are no change', async () => {
    const { table, filters } = withFilters();
    table.goToPage(2);
    filters.value = { date_from: '2026-10-14' };
    await nextTick();
    expect(table.page.value).toBe(2);
    table.loadMore();
    filters.value = { status: 'voided' };
    await nextTick();
    expect(table.page.value).toBe(0);
    expect(table.windows.value).toEqual([{ limit: 50, offset: 0 }]);
    expect(table.query.value).toEqual({ status: 'voided', sort: 'created_at', dir: 'desc' });
  });

  it('the list is filtered while the page says they narrow it, or while there is a search', () => {
    const { table, narrowed } = withFilters();
    expect(table.filtered.value).toBe(false);
    narrowed.value = true;
    expect(table.filtered.value).toBe(true);
    narrowed.value = false;
    table.search.value = '0007';
    expect(table.filtered.value).toBe(true);
  });
});

describe('windowsOf', () => {
  it('cuts the rows from a start in windows of at most 100, what one list read takes', () => {
    expect(windowsOf(0, 50)).toEqual([{ limit: 50, offset: 0 }]);
    expect(windowsOf(0, 150)).toEqual([
      { limit: 100, offset: 0 },
      { limit: 50, offset: 100 },
    ]);
    expect(windowsOf(200, 100)).toEqual([{ limit: 100, offset: 200 }]);
  });

  it('cuts them in windows of `size` when it is said, for a list that grows a few rows at a time', () => {
    expect(windowsOf(40, 50, 20)).toEqual([
      { limit: 20, offset: 40 },
      { limit: 20, offset: 60 },
      { limit: 10, offset: 80 },
    ]);
  });
});

// A list whose sort is not the table's columns (the inbox, the failed events) keeps only its pages: the same windows as a
// table with a sort, grown at the end of a phone's list past the 100 rows the server gives at once.
describe('useTablePages', () => {
  it('a page alone on a desk; a phone grows it from its first row in windows of at most 100, past 100 too', () => {
    const scope = effectScope();
    const pages = scope.run(() => useTablePages())!;
    expect(pages.windows.value).toEqual([{ limit: 50, offset: 0 }]);
    pages.loadMore();
    pages.loadMore();
    expect(pages.windows.value).toEqual([
      { limit: 100, offset: 0 },
      { limit: 50, offset: 100 },
    ]);
    pages.goToPage(1);
    expect(pages.windows.value).toEqual([{ limit: 50, offset: 50 }]);
    pages.setPageSize(20);
    expect([pages.page.value, pages.windows.value]).toEqual([0, [{ limit: 20, offset: 0 }]]);
  });

  it('takes the page size it is given, and steps back from a page emptied elsewhere', async () => {
    const scope = effectScope();
    const pages = scope.run(() => useTablePages(20))!;
    const result = shallowRef<{ rows: unknown[]; total: number; offset: number } | undefined>(undefined);
    pages.followResult(result);
    pages.goToPage(3);
    result.value = { rows: [], total: 30, offset: 60 };
    await nextTick();
    expect([pages.page.value, pages.windows.value]).toEqual([1, [{ limit: 20, offset: 20 }]]);
  });
});

describe('tablePaging: what a server-side DataTable takes from its paging state', () => {
  it('its page, page size and sort, followed as they change, and never a longest window: a phone grows to the end', () => {
    const { table } = setup({ sort: '-name', pageSize: 25 });
    const paging = tablePaging(table);
    expect(paging.value).toMatchObject({ page: 0, pageSize: 25, sort: 'name', sortDir: 'desc' });
    expect(paging.value).not.toHaveProperty('maxWindow');
    table.setSort({ sort: 'total', dir: 'asc' });
    table.goToPage(2);
    expect(paging.value).toMatchObject({ page: 2, sort: 'total', sortDir: 'asc' });
  });

  it('hands the table’s paging and sorting events to the state that keeps them', () => {
    const { table } = setup({ sort: 'name', pageSize: 25 });
    const paging = tablePaging(table);
    paging.value.onSortChange({ sort: 'total', dir: 'desc' });
    paging.value.onPageSizeChange(10);
    paging.value.onPageChange(3);
    paging.value.onLoadMore();
    expect([table.sort.value, table.dir.value, table.pageSize.value, table.page.value]).toEqual(['total', 'desc', 10, 3]);
    expect(table.windows.value).toEqual([{ limit: 20, offset: 30 }]);
  });
});
