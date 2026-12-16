// When a draft is saved: a while after the last change, one save at a time (a change during a save is saved after it),
// and at once when the page asks.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';

import { useDraftSaver } from './useDraftSaver';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function saverWith(save: () => Promise<boolean>) {
  const scope = effectScope();
  const saver = scope.run(() => useDraftSaver(save, 2000))!;
  return { saver, stop: () => scope.stop() };
}

/** A save held on its way, with a change made while it is. */
async function changedDuringASave() {
  let finish: (done: boolean) => void = () => undefined;
  const save = vi.fn().mockImplementationOnce(() => new Promise<boolean>((resolve) => (finish = resolve))).mockResolvedValue(true);
  const { saver } = saverWith(save);
  saver.schedule();
  await vi.advanceTimersByTimeAsync(2000);
  saver.schedule();
  return { save, saver, finish: (done: boolean) => finish(done) };
}

describe('useDraftSaver', () => {
  it('saves once, 2 seconds after the last change', async () => {
    const save = vi.fn().mockResolvedValue(true);
    const { saver } = saverWith(save);
    saver.schedule();
    await vi.advanceTimersByTimeAsync(1500);
    saver.schedule();
    await vi.advanceTimersByTimeAsync(1500);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(600);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('saves a change made during a save after it, never two at once', async () => {
    const { save, finish } = await changedDuringASave();
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).toHaveBeenCalledTimes(1);
    finish(true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('saves at once when asked, after the one on its way, and tells how it went', async () => {
    const save = vi.fn().mockResolvedValue(false);
    const { saver } = saverWith(save);
    saver.schedule();
    expect(await saver.flush()).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('settles: waits for the save on its way and forgets the one waiting', async () => {
    const { save, saver, finish } = await changedDuringASave();
    let settled = false;
    void saver.settle().then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(10);
    expect(settled).toBe(false);
    finish(true);
    await vi.advanceTimersByTimeAsync(5000);
    expect([settled, save.mock.calls.length]).toEqual([true, 1]);
  });

  it('forgets what was waiting when its page goes', async () => {
    const save = vi.fn().mockResolvedValue(true);
    const { saver, stop } = saverWith(save);
    saver.schedule();
    stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(save).not.toHaveBeenCalled();
  });
});
