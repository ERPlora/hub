// `useLiveList(op, query, windows)`: a server-side list that may show more rows than the server gives at once, with one
// live subscription per window of `useServerTable`. The first one is made in setup, so it pauses with the page as any
// `useLive`; the extra ones a phone opens at the end of the list live in effect scopes of their own, dropped when the
// windows shrink. The rows are joined in order as long as each window has arrived, with the count of the first and
// whatever else the first page says (the runs that failed); only the first window's loading makes the list load, so
// the rows on screen stay while the next window comes.
import type { ApiError, InputOf, LiveStatus, OpName, OutputOf } from '@erplora/ui/sdk';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { computed, effectScope, type EffectScope, onScopeDispose, shallowRef, watch } from 'vue';

import type { ListWindow } from './server-table';

type Query<Op extends OpName> = Omit<InputOf<Op>, 'limit' | 'offset'>;

interface Extra<Op extends OpName> {
  scope: EffectScope;
  live: ReturnType<typeof useLive<Op>>;
}

interface PageOut {
  rows: unknown[];
  total: number;
  offset: number;
}

export function useLiveList<Op extends OpName>(op: Op, query: () => Query<Op>, windows: () => readonly ListWindow[]) {
  const client = useLiveClient();
  const paramsOf = (index: number) => () => ({ ...query(), ...(windows()[index] ?? windows()[0]) }) as InputOf<Op>;

  const first = useLive(op, paramsOf(0));
  const extras = shallowRef<Extra<Op>[]>([]);

  watch(
    () => windows().length,
    (count) => {
      const now = [...extras.value];
      while (now.length > Math.max(0, count - 1)) now.pop()?.scope.stop();
      while (now.length < count - 1) {
        const scope = effectScope();
        const live = scope.run(() => useLive(op, paramsOf(now.length + 1), { client }))!;
        now.push({ scope, live });
      }
      extras.value = now;
    },
    { immediate: true },
  );
  onScopeDispose(() => {
    for (const extra of extras.value) extra.scope.stop();
  });

  const all = computed(() => [first, ...extras.value.map((extra) => extra.live)]);

  const data = computed<OutputOf<Op> | undefined>(() => {
    const head = first.data.value as PageOut | undefined;
    if (!head) return undefined;
    const rows = [...head.rows];
    let limit = (windows()[0] ?? { limit: head.rows.length }).limit;
    for (const [index, extra] of extras.value.entries()) {
      const part = extra.live.data.value as PageOut | undefined;
      if (!part) break;
      rows.push(...part.rows);
      limit += windows()[index + 1]?.limit ?? 0;
    }
    return { ...head, rows, limit } as OutputOf<Op>;
  });

  const status = computed<LiveStatus>(() => {
    const statuses = all.value.map((live) => live.status.value);
    if (statuses.includes('reconnecting')) return 'reconnecting';
    if (statuses.includes('error')) return 'error';
    return first.status.value === 'loading' ? 'loading' : 'live';
  });

  const error = computed<ApiError | null>(() => all.value.map((live) => live.error.value).find((e) => e !== null) ?? null);

  return { data, status, error, refresh: first.refresh };
}
