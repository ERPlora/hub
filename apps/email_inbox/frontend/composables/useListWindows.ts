// The page of a server-side list as live windows of at most 100 rows (the server's cap on `limit`), each its own
// subscription (`useLiveList`): a desk pages one page at a time; a phone grows the rows from the first one at each
// «load more». Anything that changes which rows there are starts again from the first page.
import { computed, type Ref, ref, watch } from 'vue';

/** The largest page the server serves. */
export const MAX_LIMIT = 100;

export interface ListWindow {
  limit: number;
  offset: number;
}

interface PageShape {
  rows: readonly unknown[];
  total: number;
  offset: number;
}

export function useListWindows(initialSize = 50) {
  /** 0-based, as the DataTable counts. */
  const page = ref(0);
  const pageSize = ref(initialSize);
  /** Pages the live window holds from `page` on: 1 on a desk; each «load more» on a phone adds one. */
  const grown = ref(1);

  function goToPage(n: number): void {
    page.value = n;
    grown.value = 1;
  }

  const restart = () => goToPage(0);

  function setPageSize(size: number): void {
    pageSize.value = size;
    goToPage(0);
  }

  function loadMore(): void {
    grown.value += 1;
  }

  const windows = computed<ListWindow[]>(() => {
    const start = page.value * pageSize.value;
    const rows = pageSize.value * grown.value;
    const out: ListWindow[] = [];
    for (let from = 0; from < rows; from += MAX_LIMIT) out.push({ limit: Math.min(MAX_LIMIT, rows - from), offset: start + from });
    return out;
  });

  /** A page emptied by changes elsewhere steps back to the last page that still has rows. */
  function followResult(result: Readonly<Ref<PageShape | undefined>>): void {
    watch(result, (now) => {
      if (now && now.rows.length === 0 && now.total > 0 && now.offset >= now.total) goToPage(Math.ceil(now.total / pageSize.value) - 1);
    });
  }

  return { page, pageSize, windows, goToPage, restart, setPageSize, loadMore, followResult };
}
