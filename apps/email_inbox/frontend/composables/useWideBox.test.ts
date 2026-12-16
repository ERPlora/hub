// Whether a box of the page is at least so wide, by its own width and not the window's: beside the docked assistant a
// desk's page is narrower than its window.
import { mockResizeObserver } from '@erplora/ui/testing/data-table';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { useWideBox } from './useWideBox';

function boxOf(width: number): HTMLElement {
  const box = document.createElement('div');
  Object.defineProperty(box, 'clientWidth', { configurable: true, get: () => width });
  return box;
}

function widen(box: HTMLElement, width: number): void {
  Object.defineProperty(box, 'clientWidth', { configurable: true, get: () => width });
}

function follow(box: HTMLElement) {
  let wide!: ReturnType<typeof useWideBox>;
  const element = ref<HTMLElement | null>(null);
  const Host = defineComponent({
    setup() {
      wide = useWideBox(element, 1000);
      return () => h('div');
    },
  });
  const wrapper = mount(Host);
  element.value = box;
  return { wide: () => wide.value, wrapper };
}

afterEach(() => vi.unstubAllGlobals());

describe('useWideBox', () => {
  it('measures the box as soon as it has one, and follows its width', async () => {
    const observers = mockResizeObserver();
    const box = boxOf(1200);
    const followed = follow(box);
    await nextTick();
    expect(followed.wide()).toBe(true);
    widen(box, 700);
    observers.fire();
    expect(followed.wide()).toBe(false);
    widen(box, 1000);
    observers.fire();
    expect(followed.wide()).toBe(true);
  });

  it('keeps what it said while the box measures nothing, as a page Ionic hides under the next one', async () => {
    const observers = mockResizeObserver();
    const box = boxOf(1200);
    const followed = follow(box);
    await nextTick();
    widen(box, 0);
    observers.fire();
    expect(followed.wide()).toBe(true);
  });

  it('stops following when its component goes', async () => {
    const observers = mockResizeObserver();
    const box = boxOf(1200);
    const followed = follow(box);
    await nextTick();
    followed.wrapper.unmount();
    widen(box, 600);
    observers.fire();
    expect(followed.wide()).toBe(true);
  });
});
