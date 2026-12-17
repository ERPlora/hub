// `useDesktop`: a desk, wider than a tablet lying down (1200 px), followed while mounted.
import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeMedia } from '../__tests__/fake-media';
import { DESKTOP_QUERY, useDesktop } from './desktop';

/** The window's `matchMedia`, answering `matches` until told otherwise. */
function windowMedia(matches: boolean) {
  const fake = fakeMedia(matches);
  vi.stubGlobal('matchMedia', fake.matchMedia);
  return fake;
}

/** A component that paints what `useDesktop` says, live. */
const Probe = defineComponent({
  setup() {
    const matches = useDesktop();
    return () => h('i', String(matches.value));
  },
});

afterEach(() => vi.unstubAllGlobals());

describe('useDesktop', () => {
  it('asks a width no tablet has and follows it while mounted', async () => {
    const { media, change } = windowMedia(true);
    const wrapper = mount(Probe);
    expect(window.matchMedia).toHaveBeenCalledWith(DESKTOP_QUERY);
    expect(DESKTOP_QUERY).toBe('(min-width: 1200px)');
    expect(wrapper.text()).toBe('true');
    change(false);
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toBe('false');
    wrapper.unmount();
    expect(media.removeEventListener).toHaveBeenCalled();
  });

  it('is not a desk without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(mount(Probe).text()).toBe('false');
  });
});
