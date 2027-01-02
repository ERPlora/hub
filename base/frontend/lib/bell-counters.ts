// `base.bell.counters` is live: a write anywhere in the business re-runs it on the server, so the counters are never
// polled. A counter whose figure moves as time passes with no event (a job waiting a minute with no device alive) makes
// the result carry `refresh_every`: that often, while the page is in sight, the query runs again on the server through
// the open stream (`rerun`). The live result is the only one the bell shows: a reading of its own would hide the next
// live result whenever the server found it unchanged and did not send it. A failed run keeps the last counters.
import { type ApiError, type LiveStatus, useLive } from '@erplora/ui/sdk';
import { onScopeDispose, type Ref, watch } from 'vue';

import type { BellCountersOut } from '../../../frontend/generated/operation-types/base';

export interface BellReading {
  /** The last live result; undefined before the first. */
  readonly counters: Readonly<Ref<BellCountersOut | undefined>>;
  readonly status: Readonly<Ref<LiveStatus>>;
  readonly error: Readonly<Ref<ApiError | null>>;
  /** Reopens the stream so the server runs every query again. */
  refresh(): void;
}

export function useBellCounters(): BellReading {
  const { data, status, error, refresh, rerun } = useLive('base.bell.counters', {});

  let clock: ReturnType<typeof setInterval> | undefined;
  watch(
    () => data.value?.refresh_every ?? null,
    (seconds) => {
      clearInterval(clock);
      clock = seconds ? setInterval(() => document.visibilityState !== 'hidden' && rerun(), seconds * 1000) : undefined;
    },
  );
  onScopeDispose(() => clearInterval(clock));

  return { counters: data, status, error, refresh };
}
