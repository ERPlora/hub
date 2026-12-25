import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryStorage } from '../__tests__/mount-base';
import { createIdleLock } from './idle-lock';

describe('createIdleLock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('locks once after the minutes without a touch, a key or the wheel', () => {
    const onIdle = vi.fn();
    const stop = createIdleLock(5, onIdle, { target: window, shared: memoryStorage() });
    vi.advanceTimersByTime(5 * 60_000 - 1);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(30 * 60_000);
    expect(onIdle).toHaveBeenCalledOnce();
    stop();
  });

  it.each(['pointerdown', 'keydown', 'wheel', 'touchstart'])('a %s starts the minutes again', (type) => {
    const onIdle = vi.fn();
    const stop = createIdleLock(1, onIdle, { target: window, shared: memoryStorage() });
    vi.advanceTimersByTime(50_000);
    window.dispatchEvent(new Event(type));
    vi.advanceTimersByTime(50_000);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10_000);
    expect(onIdle).toHaveBeenCalledOnce();
    stop();
  });

  it('stopped, it never locks', () => {
    const onIdle = vi.fn();
    createIdleLock(1, onIdle, { target: window, shared: memoryStorage() })();
    vi.advanceTimersByTime(10 * 60_000);
    expect(onIdle).not.toHaveBeenCalled();
  });

  it('a tab nobody touches stays open while another tab of the browser is in use, and both lock once none is', () => {
    const shared = memoryStorage();
    const [inUse, untouched] = [new EventTarget(), new EventTarget()];
    const [onInUseIdle, onUntouchedIdle] = [vi.fn(), vi.fn()];
    const stops = [createIdleLock(1, onInUseIdle, { target: inUse, shared }), createIdleLock(1, onUntouchedIdle, { target: untouched, shared })];
    vi.advanceTimersByTime(50_000);
    inUse.dispatchEvent(new Event('keydown'));
    vi.advanceTimersByTime(59_999);
    expect(onUntouchedIdle).not.toHaveBeenCalled();
    expect(onInUseIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onUntouchedIdle).toHaveBeenCalledOnce();
    expect(onInUseIdle).toHaveBeenCalledOnce();
    for (const stop of stops) stop();
  });

  it('opening another tab of the browser counts as using it', () => {
    const shared = memoryStorage();
    const [onFirstIdle, onOpenedIdle] = [vi.fn(), vi.fn()];
    const first = createIdleLock(1, onFirstIdle, { target: new EventTarget(), shared });
    vi.advanceTimersByTime(50_000);
    const opened = createIdleLock(1, onOpenedIdle, { target: new EventTarget(), shared });
    vi.advanceTimersByTime(59_999);
    expect(onFirstIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onFirstIdle).toHaveBeenCalledOnce();
    expect(onOpenedIdle).toHaveBeenCalledOnce();
    first();
    opened();
  });

  it('in a browser that keeps nothing, each tab counts its own minutes', () => {
    const refusing = Object.assign(memoryStorage(), {
      getItem: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    const target = new EventTarget();
    const onIdle = vi.fn();
    const stop = createIdleLock(1, onIdle, { target, shared: refusing });
    vi.advanceTimersByTime(50_000);
    target.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(59_999);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledOnce();
    stop();
  });
});
