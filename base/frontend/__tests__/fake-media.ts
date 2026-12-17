// A `matchMedia` answer a test controls: whether it matches now, the listeners it was given, and `change` to tell them
// the query matches or not from now on.
import { vi } from 'vitest';

export function fakeMedia(matches: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const media = {
    matches,
    addEventListener: vi.fn((_: string, fn: (event: { matches: boolean }) => void) => listeners.add(fn)),
    removeEventListener: vi.fn((_: string, fn: (event: { matches: boolean }) => void) => listeners.delete(fn)),
  };
  return { media, matchMedia: vi.fn(() => media), change: (now: boolean) => listeners.forEach((fn) => fn({ matches: now })) };
}
