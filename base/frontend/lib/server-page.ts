// The state of a server-side DataTable read through one live query: its search, its filters, its sort, its page and
// page size, and the window of rows the query asks for. A phone grows the window from the first row at the end of the
// list (a bigger `limit`, `offset` 0), so every row on screen stays live, up to the server's longest page (`max`, the
// table's `maxWindow`); past it the phone pages too. Whatever changes which rows there are starts again from the
// first page.
import type { DataTableFilters, DataTableSort, DataTableSortDir } from '@erplora/ui/components';
import { computed, type Ref, ref } from 'vue';

/** The server's longest page of a list (`PageIn.limit`). */
const SERVER_MAX = 100;

export interface ServerPageOptions<Sort extends string> {
  sort: Sort;
  dir?: DataTableSortDir;
  pageSize?: number;
  /** The most rows one query of the list returns. */
  max?: number;
}

export function useServerPage<Sort extends string>(options: ServerPageOptions<Sort>) {
  const text = ref('');
  const filters = ref<DataTableFilters>({});
  /** 0-based, as the table counts. */
  const page = ref(0);
  const pageSize = ref(options.pageSize ?? 50);
  /** Pages the window holds from `page` on: 1 on a desk; each end of a phone's list adds one. */
  const windowPages = ref(1);
  const sort = ref(options.sort) as Ref<Sort>;
  const dir = ref<DataTableSortDir>(options.dir ?? 'asc');
  const max = options.max ?? SERVER_MAX;

  function goToPage(n: number): void {
    page.value = n;
    windowPages.value = 1;
  }

  /** `v-model:search` of the table. */
  const search = computed({
    get: () => text.value,
    set: (value: string) => {
      text.value = value;
      goToPage(0);
    },
  });

  function setFilters(next: DataTableFilters): void {
    filters.value = next;
    goToPage(0);
  }

  function setSort(next: DataTableSort): void {
    sort.value = next.sort as Sort;
    dir.value = next.dir;
    goToPage(0);
  }

  function setPageSize(size: number): void {
    pageSize.value = size;
    goToPage(0);
  }

  function loadMore(): void {
    windowPages.value += 1;
  }

  const words = computed(() => text.value.trim());
  const filtered = computed(() => words.value !== '' || Object.values(filters.value).some((value) => value !== ''));
  const window = computed(() => ({ limit: Math.min(pageSize.value * windowPages.value, max), offset: page.value * pageSize.value }));

  return { search, words, filters, page, pageSize, sort, dir, max, filtered, window, goToPage, setFilters, setSort, setPageSize, loadMore };
}
