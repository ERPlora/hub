// The chat page on an iPhone: Safari moves the page down to show the box over the keyboard and leaves it there once the
// keyboard closes. The page then goes back to its top, each time; not while the keyboard is still up, nor when only the
// browser's own bars come and go, nor where the browser shrinks the page itself (Chrome on Android), nor once unmounted.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';

import { useTopAfterKeyboard } from './useTopAfterKeyboard';

const SCREEN = 629;
const KEYBOARD = 385;

const Page = defineComponent({
  setup() {
    useTopAfterKeyboard();
    return () => null;
  },
});

let page = SCREEN;
let view: EventTarget & { height: number; scale: number };
const scrollTo = vi.fn();

/** The page is `height` px tall, of which `inView` are in view, the page magnified `scale` times. */
function shows(inView: number, { height = SCREEN, scale = 1 } = {}): void {
  page = height;
  Object.assign(view, { height: inView / scale, scale });
  view.dispatchEvent(new Event('resize'));
}

beforeEach(() => {
  page = SCREEN;
  view = Object.assign(new EventTarget(), { height: SCREEN, scale: 1 });
  vi.stubGlobal('visualViewport', view);
  vi.stubGlobal('scrollTo', scrollTo);
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockImplementation(() => page);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  scrollTo.mockClear();
});

describe('useTopAfterKeyboard', () => {
  it('goes back to the top once the keyboard closes, each time', () => {
    const wrapper = mount(Page);
    shows(SCREEN - KEYBOARD);
    expect(scrollTo, 'the keyboard still up').not.toHaveBeenCalled();
    shows(SCREEN);
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' });
    shows(SCREEN - KEYBOARD);
    shows(SCREEN);
    expect(scrollTo).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it('stays while the keyboard only changes its height', () => {
    const wrapper = mount(Page);
    shows(SCREEN - KEYBOARD);
    shows(SCREEN - KEYBOARD + 45);
    expect(scrollTo).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('stays when what changes is the browser’s bars or how much the page is magnified', () => {
    const wrapper = mount(Page);
    shows(SCREEN - 80);
    shows(SCREEN);
    shows(SCREEN, { scale: 2 });
    shows(SCREEN);
    expect(scrollTo).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('stays where the browser shrinks the page to what the keyboard leaves', () => {
    const wrapper = mount(Page);
    shows(SCREEN - KEYBOARD, { height: SCREEN - KEYBOARD });
    shows(SCREEN);
    expect(scrollTo).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('stays once the page is gone', () => {
    const wrapper = mount(Page);
    shows(SCREEN - KEYBOARD);
    wrapper.unmount();
    shows(SCREEN);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('does nothing in a browser without a visual viewport', () => {
    vi.stubGlobal('visualViewport', null);
    expect(() => mount(Page).unmount()).not.toThrow();
  });
});
