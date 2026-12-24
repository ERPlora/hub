// The thread of an opened conversation is brought into the page, and again while its box grows, until the person acts.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { useThreadInView } from './useThreadInView';

let resized: () => void = () => undefined;
let disconnected = 0;
const brought = vi.fn();

beforeEach(() => {
  disconnected = 0;
  brought.mockReset();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe() {}
      disconnect() {
        disconnected += 1;
      }
    },
  );
  vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(brought);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function opened(hasMessages = true) {
  const filled = ref(hasMessages);
  const wrapper = mount(
    defineComponent({
      setup() {
        const box = ref<HTMLElement | null>(null);
        useThreadInView(box, () => filled.value);
        return () => h('div', { ref: box });
      },
    }),
  );
  return { wrapper, filled };
}

describe('useThreadInView', () => {
  it('brings the thread in as little as it takes, and again when a photo makes its box taller', () => {
    opened();
    resized();
    resized();
    expect(brought.mock.calls).toEqual([[{ block: 'nearest' }], [{ block: 'nearest' }]]);
  });

  it('waits for the messages', () => {
    const s = opened(false);
    resized();
    expect(brought).not.toHaveBeenCalled();
    s.filled.value = true;
    resized();
    expect(brought).toHaveBeenCalledTimes(1);
  });

  it.each(['pointerdown', 'wheel', 'keydown'])('leaves the page alone once the person acts (%s)', (type) => {
    opened();
    window.dispatchEvent(new Event(type));
    expect(disconnected).toBe(1);
  });

  it('lets go when the conversation closes', () => {
    opened().wrapper.unmount();
    expect(disconnected).toBe(1);
  });
});
