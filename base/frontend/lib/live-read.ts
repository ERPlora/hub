import type { ApiError, LiveStatus } from '@erplora/ui/sdk';
import { computed, type Ref } from 'vue';

/** Whether a field, a table or a figure fed by a live read has to say the read failed. An error frame always says it. A
 *  failure the stream heard before the read ever answered says it too while the stream tries again: what the read feeds
 *  has nothing to show, and a table told nothing paints its empty state. Over what it already answered it says nothing:
 *  what is painted stays until the stream is back. */
export function readFailed(status: LiveStatus, error: ApiError | null, answered: boolean): boolean {
  return !!error && (status === 'error' || !answered);
}

/** The error a field or a table fed by a live read shows: the read's own, when `readFailed` says it failed. */
export function readFailure(status: LiveStatus, error: ApiError | null, answered: boolean): ApiError | null {
  return readFailed(status, error, answered) ? error : null;
}

interface ListRead {
  status: Readonly<Ref<LiveStatus>>;
  error: Readonly<Ref<ApiError | null>>;
  data: Readonly<Ref<unknown>>;
}

/** What a live list says when it cannot be read: `blocked`, whatever the app's `blocking` says takes the whole page (the
 *  app off, no permission to see it), or `tableError`, the table's own error with «Retry» for any other failure. */
export function useListFailure<Blocked>(read: ListRead, blocking: (error: ApiError | null) => Blocked | null) {
  const blocked = computed(() => blocking(read.error.value));
  const tableError = computed(() =>
    blocked.value ? undefined : readFailure(read.status.value, read.error.value, read.data.value !== undefined)?.message,
  );
  return { blocked, tableError };
}

