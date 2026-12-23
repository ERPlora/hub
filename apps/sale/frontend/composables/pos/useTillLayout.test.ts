// The till is laid out as on a phone (the catalogue alone, the check a drawer behind the cart button) in a window as
// narrow or as low as a phone's, and wherever the till itself is narrower than the catalogue and the check need side
// by side, as beside the assistant docked on a tablet.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type Ref, shallowRef } from 'vue';

import { stubResizeObserver } from '../../../../../base/frontend/__tests__/resize-observer';
import { useTillLayout } from './useTillLayout';

/** A window's media query: whether it matches, its listeners, and a crossing of its breakpoint. */
function stubWindow(matches: boolean) {
  const queries: string[] = [];
  const listeners = new Set<() => void>();
  const media = {
    matches,
    get listening() {
      return listeners.size;
    },
    cross(now: boolean) {
      media.matches = now;
      listeners.forEach((listener) => listener());
    },
  };
  vi.stubGlobal('matchMedia', (query: string) => {
    queries.push(query);
    return {
      get matches() {
        return media.matches;
      },
      media: query,
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    };
  });
  return { media, queries };
}

const wrappers: VueWrapper[] = [];

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
  vi.unstubAllGlobals();
});

/** The till mounted; its frame comes as the page's template ref gives it: none at first, then the element. */
async function setup({ framed = true } = {}) {
  const box = shallowRef<HTMLElement | null>(null);
  let phone!: Readonly<Ref<boolean>>;
  const Till = defineComponent({
    setup() {
      ({ phone } = useTillLayout(box));
      return () => h('div');
    },
  });
  const wrapper = mount(Till);
  wrappers.push(wrapper);
  if (framed) box.value = document.createElement('div');
  await nextTick();
  return { phone, box, wrapper };
}

describe('useTillLayout', () => {
  it('asks the window whether it is as narrow as a phone (820px) or as low as one (500px)', async () => {
    const { queries } = stubWindow(false);
    await setup();
    expect(queries).toEqual(['(max-width: 820px), (max-height: 500px)']);
  });

  it('a window as narrow or as low as a phone lays the till out as on a phone; a wider one, in two columns', async () => {
    stubWindow(true);
    expect((await setup()).phone.value).toBe(true);
    vi.unstubAllGlobals();
    stubWindow(false);
    expect((await setup()).phone.value).toBe(false);
  });

  it('follows the window as it crosses the breakpoint: a phone turned, a window enlarged', async () => {
    const { media } = stubWindow(true);
    const { phone } = await setup();
    media.cross(false);
    expect(phone.value).toBe(false);
    media.cross(true);
    expect(phone.value).toBe(true);
  });

  describe('with the on-screen keyboard up', () => {
    function focusField(html = '<input inputmode="decimal">') {
      const holder = document.createElement('div');
      holder.innerHTML = html;
      document.body.append(holder);
      const field = holder.firstElementChild as HTMLElement;
      field.focus();
      return field;
    }

    afterEach(() => {
      document.body.innerHTML = '';
    });

    it('a window lowered under a text field, its width the same, keeps the till in two columns', async () => {
      const { media } = stubWindow(false);
      const { phone } = await setup();
      focusField();
      media.cross(true);
      expect(phone.value).toBe(false);
      window.dispatchEvent(new Event('resize'));
      expect(phone.value).toBe(false);
      media.cross(false);
      expect(phone.value).toBe(false);
    });

    /** Whether the till goes over to a phone's layout when the window is lowered with `html` in focus. */
    async function loweredWith(html: string) {
      vi.unstubAllGlobals();
      const { media } = stubWindow(false);
      const { phone } = await setup();
      focusField(html);
      media.cross(true);
      document.body.innerHTML = '';
      return phone.value;
    }

    it('every field the keyboard comes up for keeps the till in two columns', async () => {
      const fields = [
        '<textarea></textarea>',
        '<div contenteditable="true" tabindex="0"></div>',
        '<input>',
        ...['text', 'search', 'email', 'tel', 'url', 'number', 'password'].map((type) => `<input type="${type}">`),
      ];
      for (const html of fields) expect(await loweredWith(html), html).toBe(false);
    });

    it('a window lowered with anything else in focus is laid out as on a phone: no keyboard comes up for it', async () => {
      const others = [
        '<button type="button">+</button>',
        '<input type="checkbox">',
        '<input type="date">',
        '<div contenteditable="false" tabindex="0"></div>',
      ];
      for (const html of others) expect(await loweredWith(html), html).toBe(true);
    });

    it('turned while typing (the window changes width), the till follows the window', async () => {
      const { media } = stubWindow(false);
      const { phone } = await setup();
      focusField();
      media.cross(true);
      vi.stubGlobal('innerWidth', window.innerWidth - 300);
      window.dispatchEvent(new Event('resize'));
      expect(phone.value).toBe(true);
    });

    it('a window as low as a phone, made taller while typing, lays the till out in two columns again', async () => {
      const { media } = stubWindow(true);
      const { phone } = await setup();
      expect(phone.value).toBe(true);
      focusField();
      media.cross(false);
      expect(phone.value).toBe(false);
    });
  });

  it('a till narrower than 700px is laid out as on a phone; from 700px up, in two columns', async () => {
    stubWindow(false);
    const till = stubResizeObserver();
    const { phone } = await setup();
    till.resize(699);
    expect(phone.value).toBe(true);
    till.resize(700);
    expect(phone.value).toBe(false);
  });

  it('a reading with no width (the till hidden) leaves the layout as it was', async () => {
    stubWindow(false);
    const till = stubResizeObserver();
    const { phone } = await setup();
    till.resize(800);
    till.resize(0);
    expect(phone.value).toBe(false);
  });

  it('follows the till frame it is given, and the new one when the frame is replaced', async () => {
    stubWindow(false);
    const till = stubResizeObserver();
    const { box } = await setup({ framed: false });
    expect(till.observed()).toEqual([]);
    const first = document.createElement('div');
    box.value = first;
    await nextTick();
    expect(till.observed()).toEqual([first]);
    const second = document.createElement('div');
    box.value = second;
    await nextTick();
    expect(till.observed()).toEqual([second]);
    box.value = null;
    await nextTick();
    expect(till.observed()).toEqual([]);
  });

  it('gone from the screen, it stops following the window and lets go of the till', async () => {
    const { media } = stubWindow(false);
    const till = stubResizeObserver();
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const { wrapper } = await setup();
    expect(media.listening).toBe(1);
    expect(till.observed()).toHaveLength(1);
    const onResize = added.mock.calls.find(([type]) => type === 'resize')?.[1];
    expect(onResize).toBeTypeOf('function');
    wrapper.unmount();
    wrappers.splice(0);
    expect(media.listening).toBe(0);
    expect(till.observed()).toEqual([]);
    expect(removed).toHaveBeenCalledWith('resize', onResize);
    vi.restoreAllMocks();
  });

  it('a browser without media queries nor resize readings keeps the till in two columns', async () => {
    vi.stubGlobal('matchMedia', undefined);
    vi.stubGlobal('ResizeObserver', undefined);
    expect((await setup()).phone.value).toBe(false);
  });
});
