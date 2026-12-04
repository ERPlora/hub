// `usePhone`: the Home folds on a phone as the topbar does (767 px), and follows a crossed breakpoint. `useDesktop`: the
// side menu pinned beside the screen (992 px).
import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DESKTOP_QUERY, PHONE_QUERY, useDesktop, usePhone } from './phone';

function fakeMedia(matches: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const media = {
    matches,
    addEventListener: vi.fn((_: string, fn: (event: { matches: boolean }) => void) => listeners.add(fn)),
    removeEventListener: vi.fn((_: string, fn: (event: { matches: boolean }) => void) => listeners.delete(fn)),
  };
  vi.stubGlobal('matchMedia', vi.fn(() => media));
  return { media, change: (now: boolean) => listeners.forEach((fn) => fn({ matches: now })) };
}

/** A component that paints what `usePhone` says, live. */
const Probe = defineComponent({
  setup() {
    const matches = usePhone();
    return () => h('i', String(matches.value));
  },
});

afterEach(() => vi.unstubAllGlobals());

describe('usePhone', () => {
  it("asks the topbar's breakpoint and follows it while mounted", async () => {
    const { media, change } = fakeMedia(true);
    const wrapper = mount(Probe);
    expect(window.matchMedia).toHaveBeenCalledWith(PHONE_QUERY);
    expect(PHONE_QUERY).toBe('(max-width: 767px)');
    expect(wrapper.text()).toBe('true');
    change(false);
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toBe('false');
    wrapper.unmount();
    expect(media.removeEventListener).toHaveBeenCalled();
  });

  it('is a desk without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(mount(Probe).text()).toBe('false');
  });
});

describe('useDesktop', () => {
  it('asks the width the side menu is pinned at and follows it while mounted', async () => {
    const { change } = fakeMedia(true);
    const wrapper = mount(
      defineComponent({
        setup() {
          const matches = useDesktop();
          return () => h('i', String(matches.value));
        },
      }),
    );
    expect(window.matchMedia).toHaveBeenCalledWith(DESKTOP_QUERY);
    expect(DESKTOP_QUERY).toBe('(min-width: 992px)');
    expect(wrapper.text()).toBe('true');
    change(false);
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toBe('false');
  });
});
