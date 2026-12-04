// rereadWhile(waiting, read): a public page, with no session to open a live stream with, reads again every few seconds
// while it waits for something, and when the tab comes back; never once it stops waiting or its page goes.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { REREAD_MS, rereadWhile } from './rereadWhile';

function host(waitingAtFirst: boolean) {
  const waiting = ref(waitingAtFirst);
  const read = vi.fn();
  const wrapper = mount(
    defineComponent({
      setup() {
        rereadWhile(waiting, read);
        return () => h('div');
      },
    }),
  );
  return { waiting, read, wrapper };
}

function tabComesBack(): void {
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('rereadWhile', () => {
  it('reads again every few seconds while it waits, and stops when it no longer does', async () => {
    const s = host(false);
    s.waiting.value = true;
    await vi.advanceTimersByTimeAsync(REREAD_MS * 2);
    expect(s.read).toHaveBeenCalledTimes(2);
    s.waiting.value = false;
    await vi.advanceTimersByTimeAsync(REREAD_MS * 3);
    expect(s.read).toHaveBeenCalledTimes(2);
  });

  it('reads when the tab comes back, only while it waits', async () => {
    const s = host(false);
    s.waiting.value = true;
    await vi.advanceTimersByTimeAsync(0);
    tabComesBack();
    expect(s.read).toHaveBeenCalledTimes(1);
    s.waiting.value = false;
    await vi.advanceTimersByTimeAsync(0);
    tabComesBack();
    expect(s.read).toHaveBeenCalledTimes(1);
  });

  it('reads no more once its page goes', async () => {
    const s = host(false);
    s.waiting.value = true;
    await vi.advanceTimersByTimeAsync(0);
    s.wrapper.unmount();
    tabComesBack();
    await vi.advanceTimersByTimeAsync(REREAD_MS * 3);
    expect(s.read).not.toHaveBeenCalled();
  });
});
