// The page of a server-side list as windows of at most 100 rows: a desk shows one page at a time; a phone grows the
// rows from the first one at each «load more»; anything that changes which rows there are starts again from the first
// page, and a page emptied by changes elsewhere steps back to the last one with rows.
import { describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';

import { useListWindows } from './useListWindows';

describe('useListWindows', () => {
  it('shows the first page of 50 at first', () => {
    const list = useListWindows();
    expect(list.windows.value).toEqual([{ limit: 50, offset: 0 }]);
  });

  it('goes to a page alone, and grows from it in windows of at most 100 on each «load more»', () => {
    const list = useListWindows();
    list.goToPage(2);
    expect(list.windows.value).toEqual([{ limit: 50, offset: 100 }]);
    list.goToPage(0);
    list.loadMore();
    list.loadMore();
    expect(list.windows.value).toEqual([
      { limit: 100, offset: 0 },
      { limit: 50, offset: 100 },
    ]);
  });

  it('starts again from the first page alone', () => {
    const list = useListWindows();
    list.goToPage(3);
    list.loadMore();
    list.restart();
    expect(list.windows.value).toEqual([{ limit: 50, offset: 0 }]);
  });

  it('takes another page size from the first page', () => {
    const list = useListWindows();
    list.goToPage(1);
    list.setPageSize(25);
    expect(list.windows.value).toEqual([{ limit: 25, offset: 0 }]);
  });

  it('steps back from a page emptied by changes elsewhere to the last one with rows', async () => {
    const list = useListWindows();
    const result = ref<{ rows: unknown[]; total: number; offset: number } | undefined>();
    list.followResult(result);
    list.goToPage(2);
    result.value = { rows: [], total: 60, offset: 100 };
    await nextTick();
    expect(list.page.value).toBe(1);
  });
});
