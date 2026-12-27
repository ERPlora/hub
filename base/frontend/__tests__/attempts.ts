// What the tests of a window share when the answer of its write was lost: the keys it sent, one after another, and the
// window closed and opened again, and the cases every such window shares.
import type { VueWrapper } from '@vue/test-utils';
import { expect, it } from 'vitest';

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

/** An answer that never gets to the page: the connection is cut on its way. */
export const lostAnswer = (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch'));

/** The key of each write sent to `path`, in order. */
export const attemptKeys = (sent: { path: string; body: unknown }[], path: string): (string | undefined)[] =>
  sent.filter((call) => call.path === path).map((call) => (call.body as { attempt_key?: string }).attempt_key);

export async function openedAgain(wrapper: Pick<VueWrapper, 'setProps'>): Promise<void> {
  await wrapper.setProps({ open: false });
  await wrapper.setProps({ open: true });
  await flush();
}

/** A window whose write was sent once and its answer lost: what the shared cases press and read. */
export interface LostOnce {
  wrapper: Pick<VueWrapper, 'setProps' | 'emitted'>;
  /** What the window says above its fields. */
  error: () => string | undefined;
  /** The attempt key of each write sent, in order. */
  keys: () => (string | undefined)[];
  press: () => Promise<void>;
  /** Fills what the write needs, as before the first try. */
  fill: () => Promise<void>;
  /** Changes something of what was typed. */
  change: () => Promise<void>;
  answer: (status: number, body: unknown) => void;
}

/** What a test tells of its window: how it fills it, presses it, changes it and reads it, and the writes it sent. */
export interface LostWindow {
  fill: () => Promise<void>;
  press: () => Promise<void>;
  change: () => Promise<void>;
  error: () => string | undefined;
  posts: () => { body: unknown }[];
  /** A window that lives in a page, opened and closed as the page does it (the mount's own, when not given). */
  wrapper?: LostOnce['wrapper'];
}

/** The window `mounted` opened, filled and pressed once with the connection cut: the answer of its write is lost. */
export async function pressedWithTheAnswerLost<M extends { net: { onApi: (reply: () => Promise<Response>) => void } }>(
  mounted: M,
  window: LostWindow,
) {
  mounted.net.onApi(lostAnswer);
  await window.fill();
  await window.press();
  return { ...mounted, ...window, keys: () => window.posts().map((call) => (call.body as { attempt_key?: string }).attempt_key) };
}

export interface LostWrite {
  said: Record<'en' | 'es', string>;
  key: RegExp;
  /** The server's answer to the same attempt: the status and the record the first try made. */
  made: [number, unknown];
  /** The code with which the server refuses the attempt's key sent with other content. */
  reused: string;
  lostOnce: (locale?: 'en' | 'es') => Promise<LostOnce>;
}

/** The cases every window with a lost answer shares: it says that it could not be confirmed, pressing again is the same
 *  attempt, changed first it says what the server answers and the next press is another attempt, and so is opening it
 *  again. */
export function itAnswersALostWrite(write: LostWrite): void {
  it.each(['en', 'es'] as const)('says that it could not be confirmed (%s)', async (locale) => {
    expect((await write.lostOnce(locale)).error()).toBe(write.said[locale]);
  });

  it('is the same attempt when pressed again, and closes', async () => {
    const s = await write.lostOnce();
    s.answer(...write.made);
    await s.press();
    const [lost, again] = s.keys();
    expect(lost).toMatch(write.key);
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('changed before pressing again, it says what the server made, and pressing once more is another attempt', async () => {
    const s = await write.lostOnce();
    const made = 'It was already made, as it was before your latest changes.';
    s.answer(409, { error: { code: write.reused, message: made } });
    await s.change();
    await s.press();
    expect(s.error()).toBe(made);
    await s.press();
    lastOfIsAnotherAttempt(3, s.keys(), write.key);
  });

  it('opened again, is another attempt', async () => {
    const s = await write.lostOnce();
    await openedAgain(s.wrapper);
    expect(s.error()).toBeUndefined();
    await s.fill();
    await s.press();
    lastOfIsAnotherAttempt(2, s.keys(), write.key);
  });
}
