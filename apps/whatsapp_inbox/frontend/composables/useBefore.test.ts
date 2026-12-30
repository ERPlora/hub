// A moment that passes while the screen is open: true before it, false from it on.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';

import { useBefore } from './useBefore';

const NOW = new Date('2026-10-15T10:00:00Z');

beforeEach(() => vi.useFakeTimers({ now: NOW }));
afterEach(() => vi.useRealTimers());

function setup(end: string | null) {
  const moment = ref(end);
  const scope = effectScope();
  const before = scope.run(() => useBefore(() => moment.value))!;
  return { before, moment, stop: () => scope.stop() };
}

describe('useBefore', () => {
  it('turns false by itself when the moment comes', () => {
    const { before } = setup('2026-10-15T10:30:00Z');
    expect(before.value).toBe(true);
    vi.advanceTimersByTime(29 * 60_000);
    expect(before.value).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(before.value).toBe(false);
  });

  it('is false with no moment or with one already past', () => {
    expect(setup(null).before.value).toBe(false);
    expect(setup('2026-10-15T09:59:00Z').before.value).toBe(false);
  });

  it('follows a moment that changes', async () => {
    const { before, moment } = setup('2026-10-15T10:30:00Z');
    moment.value = '2026-10-15T11:00:00Z';
    await Promise.resolve();
    vi.advanceTimersByTime(45 * 60_000);
    expect(before.value).toBe(true);
  });

  it('leaves no timer behind', () => {
    const { stop } = setup('2026-10-15T10:30:00Z');
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
