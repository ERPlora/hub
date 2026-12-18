// `useLiveAllRows(op, query)`: every row of a live list a screen needs whole (a sheet to print, the agenda's range, a
// floor plan), up to a thousand, through `useLiveList`: one window of a hundred (the server's cap on a list's `limit`)
// first, then as many as its total asks. The rows are joined in order as long as each window has come, so they never
// jump; the list loads until every window has answered and is complete once they all have.
import type { InputOf, OpName, OutputOf } from '@erplora/ui/sdk';
import { computed, shallowRef, watch } from 'vue';

import { useLiveList } from './live-list';
import { MAX_LIMIT, windowsOf } from './server-table';

/** The most rows a whole list follows: ten windows. */
export const MAX_ROWS = 1000;

interface Page<Row> {
  rows: Row[];
  total: number;
  limit: number;
}

type RowOf<Op extends OpName> = OutputOf<Op> extends { rows: (infer Row)[] } ? Row : never;
type Query<Op extends OpName> = Omit<InputOf<Op>, 'limit' | 'offset'>;

/** Whole windows, so a row more or less never changes what the last one asks. */
const windowsFor = (total: number) => windowsOf(0, Math.max(1, Math.ceil(Math.min(total, MAX_ROWS) / MAX_LIMIT)) * MAX_LIMIT);

export function useLiveAllRows<Op extends OpName>(op: Op, query: () => Query<Op> = () => ({}) as Query<Op>) {
  const windows = shallowRef(windowsFor(0));
  const list = useLiveList(op, query, () => windows.value);
  const page = computed(() => list.data.value as Page<RowOf<Op>> | undefined);
  const total = computed(() => page.value?.total ?? 0);
  watch(total, (now) => {
    windows.value = windowsFor(now);
  });

  const rows = computed<RowOf<Op>[]>(() => page.value?.rows ?? []);
  const complete = computed(() => !!page.value && page.value.limit >= Math.min(page.value.total, MAX_ROWS));

  return { rows, total, complete, status: list.status, error: list.error, refresh: list.refresh };
}
