import { describe, expect, it } from 'vitest';

import { PAGE_MAX, usePageWindow } from './page-window';

describe('usePageWindow', () => {
  it('asks for the first page of 50', () => {
    const list = usePageWindow();
    expect(list.window.value).toEqual({ limit: 50, offset: 0 });
  });

  it('a desk turns the page one page at a time', () => {
    const list = usePageWindow();
    list.goToPage(2);
    expect([list.page.value, list.window.value]).toEqual([2, { limit: 50, offset: 100 }]);
  });

  it('a phone grows its window from the page it is on, never past the longest page the server gives', () => {
    const list = usePageWindow();
    list.loadMore();
    expect(list.window.value).toEqual({ limit: 100, offset: 0 });
    list.loadMore();
    expect(list.window.value).toEqual({ limit: PAGE_MAX, offset: 0 });
  });

  it('a new page or a new page size shows one page alone again, from the first one for a new size', () => {
    const list = usePageWindow(25);
    list.loadMore();
    list.goToPage(1);
    expect(list.window.value).toEqual({ limit: 25, offset: 25 });
    list.loadMore();
    list.setPageSize(10);
    expect([list.page.value, list.window.value]).toEqual([0, { limit: 10, offset: 0 }]);
  });
});
