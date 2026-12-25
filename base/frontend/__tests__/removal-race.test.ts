import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { raceRemoval } from './removal-race';

/** A screen that paints an inline notice when the live notice arrives, mounted outside the document. */
function screenThatWarns() {
  const warned = ref(false);
  const wrapper = mount(
    defineComponent({
      setup: () => () => h('div', [warned.value ? h('div', { class: 'inline-feedback', 'data-tone': 'danger' }, 'The record could not be loaded.') : null]),
    }),
  );
  return { wrapper, warn: () => (warned.value = true) };
}

function race(screen: ReturnType<typeof screenThatWarns>) {
  return {
    net: { onApi: (reply: () => Promise<Response>) => void reply() },
    saysGone: () => false,
    remove: async () => undefined,
    notice: screen.warn,
    answer: {},
    settle: nextTick,
    root: screen.wrapper.element,
  };
}

describe('raceRemoval', () => {
  it.each(['notice', 'answer'] as const)('counts an inline notice painted meanwhile in the screen\'s own root, which its test did not look for (first by the %s)', async (first) => {
    const screen = screenThatWarns();
    expect(screen.wrapper.element.isConnected).toBe(false);
    expect(await raceRemoval(first, race(screen))).toBe(true);
  });

  it('does not count a notice that was already on screen before the removal', async () => {
    const screen = screenThatWarns();
    screen.warn();
    await nextTick();
    expect(await raceRemoval('notice', { ...race(screen), notice: () => undefined })).toBe(false);
  });
});
