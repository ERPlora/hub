// `useMediaQuery`: whether a media query matches, followed while the component or the effect scope that asked lives.
import { describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick } from 'vue';

import { useMediaQuery } from './media-query';

function fakeMedia(matches: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const media = {
    matches,
    addEventListener: vi.fn((_: string, fn: (event: { matches: boolean }) => void) => listeners.add(fn)),
    removeEventListener: vi.fn((_: string, fn: (event: { matches: boolean }) => void) => listeners.delete(fn)),
  };
  return { media, matchMedia: vi.fn(() => media), change: (now: boolean) => listeners.forEach((fn) => fn({ matches: now })) };
}

describe('useMediaQuery', () => {
  it('answers the query and follows it until its scope ends', async () => {
    const { media, matchMedia, change } = fakeMedia(true);
    const scope = effectScope();
    const matches = scope.run(() => useMediaQuery('(prefers-color-scheme: dark)', matchMedia))!;
    expect(matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
    expect(matches.value).toBe(true);
    change(false);
    await nextTick();
    expect(matches.value).toBe(false);
    scope.stop();
    expect(media.removeEventListener).toHaveBeenCalled();
    change(true);
    expect(matches.value).toBe(false);
  });

  it('without matchMedia nothing matches', () => {
    vi.stubGlobal('matchMedia', undefined);
    const scope = effectScope();
    expect(scope.run(() => useMediaQuery('(min-width: 1px)'))!.value).toBe(false);
    scope.stop();
    vi.unstubAllGlobals();
  });
});
