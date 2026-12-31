// The till's lists (open checks, categories, products, services, quick notes): followed live from one window of `size`
// rows; «Load more» opens the next window once the ones asked have answered, and a new query (another category, another
// search) starts again from one window.
import { type ApiError, type InputOf, type LiveStatus, type OpName, stableJson } from '@erplora/ui/sdk';
import { MAX_LIMIT, useLiveList, windowsOf } from '@erplora/ui/components';
import { computed, type ComputedRef, type Ref, shallowRef, watch } from 'vue';

interface Page<Row> {
  rows: Row[];
  total: number;
  limit: number;
}

export interface LoadMoreList<Row> {
  rows: ComputedRef<Row[]>;
  /** Rows that match; `undefined` until the first window answers. */
  total: ComputedRef<number | undefined>;
  /** There are rows past the windows open. */
  hasMore: ComputedRef<boolean>;
  status: ComputedRef<LiveStatus>;
  /** The query of now has no answer yet, whatever the connection says: what the list says it loads by. */
  pending: Readonly<Ref<boolean>>;
  error: ComputedRef<ApiError | null>;
  loadMore(): void;
  refresh(): void;
}

export function useLoadMoreList<Op extends OpName, Row = unknown>(op: Op, query: () => object, size: number): LoadMoreList<Row> {
  if (size < 1 || size > MAX_LIMIT) throw new RangeError(`A window holds 1 to ${MAX_LIMIT} rows, not ${size}.`);

  const count = shallowRef(1);
  watch(
    () => stableJson(query()),
    () => {
      count.value = 1;
    },
  );
  const asked = computed(() => count.value * size);
  const list = useLiveList(op, query as () => Omit<InputOf<Op>, 'limit' | 'offset'>, () => windowsOf(0, asked.value, size));
  const page = computed(() => list.data.value as Page<Row> | undefined);

  const total = computed(() => page.value?.total);
  const hasMore = computed(() => total.value !== undefined && asked.value < total.value);
  /** Every window asked has answered, so a second tap never asks two windows at once. */
  const answered = computed(() => page.value?.limit === asked.value && !list.pending.value);

  function loadMore(): void {
    if (hasMore.value && answered.value) count.value += 1;
  }

  return {
    rows: computed(() => page.value?.rows ?? []),
    total,
    hasMore,
    status: list.status,
    pending: list.pending,
    error: list.error,
    loadMore,
    refresh: list.refresh,
  };
}
