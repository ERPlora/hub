// What the live windows of one list say together: reconnecting, failed or loading if any of them is (in that order),
// else live; and the first error any of them has.
import type { ApiError, LiveStatus, UseLive } from '@erplora/ui/sdk';
import { computed, type ComputedRef, type Ref } from 'vue';

type LiveWindow = Pick<UseLive<unknown>, 'status' | 'error'>;

export function liveWindowsState(all: Ref<readonly LiveWindow[]>): {
  status: ComputedRef<LiveStatus>;
  error: ComputedRef<ApiError | null>;
} {
  const status = computed<LiveStatus>(() => {
    const states = all.value.map((live) => live.status.value);
    if (states.includes('reconnecting')) return 'reconnecting';
    if (states.includes('error')) return 'error';
    if (states.includes('loading')) return 'loading';
    return 'live';
  });
  const error = computed(() => all.value.map((live) => live.error.value).find((e): e is ApiError => !!e) ?? null);
  return { status, error };
}
