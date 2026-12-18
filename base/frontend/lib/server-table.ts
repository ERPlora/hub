// The state of a server-side DataTable, while the table speaks column and direction. The list read takes the sort as one
// value, the column with a leading «-» for descending (`name`, `-start_date`), or, with `sortForm: 'split'`, as `sort` and
// `dir` apart. On a phone the end of the list grows the rows from the page's first one; they are cut in windows of at
// most 100 rows, because the server refuses a bigger `limit`, and each window is one live subscription (`useLiveList`).
// A page with filters of its own hands them over as `filters`: they lead the query, and a change of what they say starts
// again from the first page. A list whose sort is not the table's columns keeps only its pages (`useTablePages`).
import type { DataTableSort, DataTableSortDir } from '@erplora/ui/components';
import { computed, type Ref, ref, watch } from 'vue';

import { stepBackWhenEmptied } from './emptied-page';

export const MAX_LIMIT = 100;

export interface ListWindow {
  limit: number;
  offset: number;
}

export type SortForm = 'signed' | 'split';

/** `S`: the sorts the list read takes, when the page names them; any text otherwise. */
export interface ServerTableQuery<S extends string = string> {
  search?: string;
  sort: S;
}

export interface SplitSortQuery<S extends string = string> extends ServerTableQuery<S> {
  dir: DataTableSortDir;
}

export interface ServerTableOptions<S extends string = string, F extends SortForm = SortForm> {
  /** The first sort: the column, with a leading «-» when descending. */
  sort: NoInfer<S> | `-${NoInfer<S>}`;
  pageSize?: number;
  /** How the list read takes the sort: one value with its «-» (the default), or `sort` and `dir` apart. */
  sortForm?: F;
  /** The longest search the list read takes: a longer one is cut to it. */
  maxSearch?: number;
  /** The page's own filters, as the list read takes them. */
  filters?: () => object;
  /** The page's own filters narrow the rows. */
  narrowed?: () => boolean;
}

type QueryOf<F extends SortForm, S extends string> = F extends 'split' ? SplitSortQuery<S> : ServerTableQuery<S>;

export function windowsOf(start: number, rows: number, size = MAX_LIMIT): ListWindow[] {
  const out: ListWindow[] = [];
  for (let taken = 0; taken < rows; taken += size) {
    out.push({ limit: Math.min(size, rows - taken), offset: start + taken });
  }
  return out;
}

/** The pages of a server-side list and the windows that read them. */
export function useTablePages(size = 50) {
  /** 0-based, as the DataTable counts. */
  const page = ref(0);
  const pageSize = ref(size);
  /** Pages the rows hold from `page` on: 1 on a desk; each end of the list reached on a phone adds one. */
  const windowPages = ref(1);

  function goToPage(n: number): void {
    page.value = n;
    windowPages.value = 1;
  }
  function setPageSize(n: number): void {
    pageSize.value = n;
    goToPage(0);
  }
  function loadMore(): void {
    windowPages.value += 1;
  }
  const windows = computed(() => windowsOf(page.value * pageSize.value, pageSize.value * windowPages.value));
  const followResult = (result: Readonly<Ref<unknown>>): void => stepBackWhenEmptied(result, pageSize, goToPage);

  return { page, pageSize, windows, goToPage, setPageSize, loadMore, followResult };
}

export function useServerTable<S extends string = string, F extends SortForm = 'signed'>(options: ServerTableOptions<S, F>) {
  const text = ref('');
  const pages = useTablePages(options.pageSize);
  const sort = ref(options.sort.replace(/^-/, ''));
  const dir = ref<DataTableSortDir>(options.sort.startsWith('-') ? 'desc' : 'asc');
  const narrowed = ref(false);
  const { goToPage } = pages;

  const search = computed({
    get: () => text.value,
    set: (value: string) => {
      text.value = value;
      goToPage(0);
    },
  });
  function setSort(next: DataTableSort): void {
    sort.value = next.sort;
    dir.value = next.dir;
    goToPage(0);
  }
  /** The page changed its own filters: from the first page again, saying whether they narrow the rows. */
  function restart(state: { narrowed: boolean }): void {
    narrowed.value = state.narrowed;
    goToPage(0);
  }

  /** By what they say: the same filters in a new object are no change. */
  const pageFilters = computed(() => JSON.stringify(options.filters?.() ?? {}));
  watch(pageFilters, () => goToPage(0));

  const filtered = computed(() => text.value.trim() !== '' || narrowed.value || (options.narrowed?.() ?? false));
  const query = computed(() => {
    const own = JSON.parse(pageFilters.value) as object;
    const search = text.value.trim().slice(0, options.maxSearch) || undefined;
    if (options.sortForm === 'split') return { ...own, search, sort: sort.value, dir: dir.value } as QueryOf<F, S>;
    return { ...own, search, sort: dir.value === 'desc' ? `-${sort.value}` : sort.value } as QueryOf<F, S>;
  });
  const params = computed(() => ({ ...query.value, ...pages.windows.value[0] }));

  return { ...pages, search, sort, dir, filtered, query, params, setSort, restart };
}

/** The paging state of a server-side list: `useServerTable`'s, or a page's own with the same names. */
export interface PagingState {
  page: Readonly<Ref<number>>;
  pageSize: Readonly<Ref<number>>;
  sort: Readonly<Ref<string>>;
  dir: Readonly<Ref<DataTableSortDir>>;
  goToPage: (n: number) => void;
  loadMore: () => void;
  setPageSize: (size: number) => void;
  setSort: (next: DataTableSort) => void;
}

/** What a server-side DataTable takes from its paging state, spread with `v-bind`: its page, page size and sort, and the
 *  handlers of its paging and sorting events. */
export function tablePaging(state: PagingState) {
  return computed(() => ({
    page: state.page.value,
    pageSize: state.pageSize.value,
    sort: state.sort.value,
    sortDir: state.dir.value,
    onPageChange: state.goToPage,
    onLoadMore: state.loadMore,
    onPageSizeChange: state.setPageSize,
    onSortChange: state.setSort,
  }));
}
