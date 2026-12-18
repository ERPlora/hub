// Every row of a list the agenda shows whole (its range, the bookings to confirm), followed live in windows of 100 (the
// server's cap on `limit`): one window first, then as many as its total needs, up to `max` rows.
import type { ApiError, InputOf, LiveStatus, OpName } from '@erplora/ui/sdk';
import { computed, type ComputedRef, shallowRef, watch } from 'vue';

import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { MAX_LIMIT, windowsOf } from '../../../../base/frontend/lib/server-table';

/** The most rows a whole list follows: ten windows of 100. */
export const WHOLE_LIST_MAX = 1000;

interface Page<Row> {
  rows: Row[];
  total: number;
}

export interface WholeList<Row> {
  rows: ComputedRef<Row[]>;
  status: ComputedRef<LiveStatus>;
  error: ComputedRef<ApiError | null>;
  refresh(): void;
}

export function useWholeList<Op extends OpName, Row = unknown>(op: Op, query: () => object, max = WHOLE_LIST_MAX): WholeList<Row> {
  const wanted = shallowRef(MAX_LIMIT);
  const list = useLiveList(op, query as () => Omit<InputOf<Op>, 'limit' | 'offset'>, () => windowsOf(0, wanted.value));
  const page = computed(() => list.data.value as Page<Row> | undefined);
  watch(
    () => page.value?.total,
    (total) => {
      wanted.value = Math.min(max, Math.max(MAX_LIMIT, total ?? 0));
    },
  );
  return { rows: computed(() => page.value?.rows ?? []), status: list.status, error: list.error, refresh: list.refresh };
}
