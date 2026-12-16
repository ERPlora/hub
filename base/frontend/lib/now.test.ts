import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useNow } from './now';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 15, 23, 59, 30));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useNow', () => {
  it('moves on by itself every interval, also across midnight', () => {
    const scope = effectScope();
    const now = scope.run(() => useNow(60_000))!;
    expect(now.value).toEqual(new Date(2026, 11, 15, 23, 59, 30));

    vi.advanceTimersByTime(59_999);
    expect(now.value).toEqual(new Date(2026, 11, 15, 23, 59, 30));

    vi.advanceTimersByTime(1);
    expect(now.value).toEqual(new Date(2026, 11, 16, 0, 0, 30));
    scope.stop();
  });

  it('stops ticking with the component that uses it', () => {
    const scope = effectScope();
    scope.run(() => useNow(60_000));
    expect(vi.getTimerCount()).toBe(1);

    scope.stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
