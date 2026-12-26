// What the tests of a window share when the answer of its write was lost: the keys it sent, one after another, and the
// window closed and opened again.
import type { VueWrapper } from '@vue/test-utils';
import { expect } from 'vitest';

import { flush } from './mount-in-shell';

/** `sent` writes went out: the last one is an attempt of its own, and the ones before it were all the same one. */
export function lastOfIsAnotherAttempt(sent: number, keys: (string | undefined)[], shape: RegExp): void {
  expect(keys).toHaveLength(sent);
  const [first] = keys;
  const last = keys.at(-1);
  expect(first).toMatch(shape);
  expect(last).toMatch(shape);
  expect(last).not.toBe(first);
  expect(new Set(keys.slice(0, -1))).toEqual(new Set([first]));
}

export async function openedAgain(wrapper: Pick<VueWrapper, 'setProps'>): Promise<void> {
  await wrapper.setProps({ open: false });
  await wrapper.setProps({ open: true });
  await flush();
}
