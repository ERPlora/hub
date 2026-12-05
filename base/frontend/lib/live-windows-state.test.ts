import type { ApiError, LiveStatus } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import { computed, ref, shallowRef } from 'vue';

import { liveWindowsState } from './live-windows-state';

const liveWindow = (status: LiveStatus, error: ApiError | null = null) => ({ status: ref(status), error: ref(error) });
const failure = (code: string) => ({ code, message: code, status: 500 }) as ApiError;

describe('liveWindowsState', () => {
  it('says reconnecting, then failed, then loading if any window is, and live when all are', () => {
    const windows = shallowRef([liveWindow('live'), liveWindow('live')]);
    const { status } = liveWindowsState(computed(() => windows.value));
    expect(status.value).toBe('live');
    windows.value = [liveWindow('live'), liveWindow('loading')];
    expect(status.value).toBe('loading');
    windows.value = [liveWindow('loading'), liveWindow('error')];
    expect(status.value).toBe('error');
    windows.value = [liveWindow('error'), liveWindow('reconnecting')];
    expect(status.value).toBe('reconnecting');
  });

  it('gives the first error of the windows, or none', () => {
    const windows = shallowRef([liveWindow('live')]);
    const { error } = liveWindowsState(computed(() => windows.value));
    expect(error.value).toBeNull();
    windows.value = [liveWindow('live'), liveWindow('error', failure('first')), liveWindow('error', failure('second'))];
    expect(error.value?.code).toBe('first');
  });
});
