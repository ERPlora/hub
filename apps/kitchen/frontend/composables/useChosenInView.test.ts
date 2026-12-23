// `useChosenInView`: the chosen button of a sliding row is brought to its middle once the buttons have their width,
// again when the row changes its width or its buttons, and never because something else on the screen was painted.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { stubResizeObserver } from '../../../../base/frontend/__tests__/resize-observer';
import { useChosenInView } from './useChosenInView';

const ROW_WIDTH = 300;
const BUTTON_WIDTH = 100;

let sizes: ReturnType<typeof stubResizeObserver>;

beforeEach(() => {
  sizes = stubResizeObserver();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function setup(names: string[], chosen: string) {
  const options = ref(names);
  const painted = ref(0);
  /** What a button measures: nothing until Ionic paints it. */
  let width = 0;
  const wrapper = mount(
    defineComponent({
      setup() {
        const row = ref<HTMLElement | null>(null);
        useChosenInView(row, options);
        return () =>
          h(
            'div',
            { ref: row, '.value': chosen, 'data-painted': painted.value },
            options.value.map((name) => h('ion-segment-button', { key: name, '.value': name })),
          );
      },
    }),
  );
  const row = wrapper.element as HTMLElement;
  Object.defineProperty(row, 'clientWidth', { get: () => ROW_WIDTH });
  const layOut = () => {
    for (const [index, button] of [...row.children].entries()) {
      Object.defineProperty(button, 'offsetWidth', { configurable: true, get: () => width });
      Object.defineProperty(button, 'offsetLeft', { configurable: true, get: () => index * width });
    }
  };
  layOut();
  await nextTick();
  return {
    wrapper,
    row,
    options,
    painted,
    /** Ionic paints the buttons: they take their width and the browser says so. */
    paint() {
      width = BUTTON_WIDTH;
      layOut();
      sizes.resize(BUTTON_WIDTH);
    },
  };
}

describe('useChosenInView', () => {
  it('brings the chosen button to the middle of the row once the buttons have their width', async () => {
    const s = await setup(['all', 'a', 'b', 'c', 'd', 'e'], 'd');
    s.paint();
    expect(s.row.scrollLeft).toBe(4 * BUTTON_WIDTH - (ROW_WIDTH - BUTTON_WIDTH) / 2);
  });

  it('follows the buttons that arrive later', async () => {
    const s = await setup(['all'], 'c');
    s.paint();
    expect(s.row.scrollLeft).toBe(0);
    s.options.value = ['all', 'a', 'b', 'c'];
    await nextTick();
    s.paint();
    expect(s.row.scrollLeft).toBe(3 * BUTTON_WIDTH - (ROW_WIDTH - BUTTON_WIDTH) / 2);
  });

  it('leaves the row where a finger slid it while its buttons stay the same', async () => {
    const s = await setup(['all', 'a', 'b', 'c'], 'c');
    s.paint();
    s.row.scrollLeft = 0;
    s.options.value = ['all', 'a', 'b', 'c'];
    s.painted.value++;
    await nextTick();
    expect(s.row.scrollLeft).toBe(0);
  });

  it('stops following with the screen', async () => {
    const s = await setup(['all', 'a'], 'a');
    expect(sizes.observed().length).toBeGreaterThan(0);
    s.wrapper.unmount();
    expect(sizes.observed()).toEqual([]);
  });
});
