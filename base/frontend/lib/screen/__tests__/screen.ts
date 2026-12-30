// Mounts what a screen test reads and fills: real Ionic fields and @erplora/ui components inside an Ionic page of the
// router outlet, beside another page Ionic keeps hidden, as the app has them. Its windows and pickers need the overlay
// doubles of `overlay-elements.ts`, mocked by the file of the test.
import { createShellI18n } from '@erplora/ui/shell';
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, type VNode } from 'vue';

/** Lets Vue render, Ionic's elements load and a window's `didPresent` (next tick) land. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await nextTick();
    await flushPromises();
  }
}

/** Mounts `render` as the page shown, beside one Ionic keeps hidden. */
export async function mountScreen(render: () => VNode | VNode[]) {
  const Screen = defineComponent({
    setup: () => () =>
      h('ion-router-outlet', [
        h('div', { class: 'ion-page', 'data-testid': 'shown' }, render()),
        // After going back, the page left stays after the one shown until Ionic removes it.
        h('div', { class: 'ion-page ion-page-hidden', 'aria-hidden': 'true' }, [h('ion-title', 'Left'), h('input', { 'aria-label': 'Left field' })]),
      ]),
  });
  const wrapper = mount(Screen, {
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: 'en' })] },
  });
  await settle();
  return { wrapper, page: wrapper.get('[data-testid="shown"]').element as HTMLElement };
}
