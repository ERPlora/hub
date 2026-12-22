// What a page's test checks of a window it keeps in the page only while in use (useWindowMount): closing it, Ionic closes
// its modal (`didDismiss`) before the window leaves the page; taken out first, the screen underneath would stay hidden
// from a screen reader.
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { expect } from 'vitest';
import type { Component } from 'vue';

/** Closes the open window `window` of `wrapper` with `close`: its modal closes, and only then the window leaves. */
export async function expectClosedBeforeLeaving(wrapper: VueWrapper, window: Component, close: () => unknown): Promise<void> {
  const modal = wrapper.findComponent(window).findComponent({ name: 'IonModal' });
  expect(modal.exists(), 'the window is open').toBe(true);
  await close();
  await flushPromises();
  // Ionic finishes closing in microtasks after its didDismiss, and the window leaves on the next task.
  await new Promise((resolve) => setTimeout(resolve, 0));
  await flushPromises();
  expect(modal.emitted('didDismiss'), 'Ionic closed the window before it left the page').toHaveLength(1);
  expect(wrapper.findComponent(window).exists(), 'the window left the page once closed').toBe(false);
}
