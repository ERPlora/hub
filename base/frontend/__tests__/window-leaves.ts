// What a page's test checks of a window it keeps in the page only while in use (useWindowMount): closing it, Ionic closes
// its modal (`didDismiss`) before the window leaves the page; taken out first, the screen underneath would stay hidden
// from a screen reader.
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { expect } from 'vitest';
import type { Component } from 'vue';

/** Ionic done with a window told to close: its didDismiss is said first, and the window leaves on the task after it.
 *  `flushPromises` alone does not wait for that task, and a wait armed before the didDismiss can end before it. */
export async function afterIonic(): Promise<void> {
  await flushPromises();
  await new Promise((resolve) => setTimeout(resolve, 0));
  await flushPromises();
}

/** Closes the open window `window` of `wrapper` with `close`: its modal closes, and only then the window leaves. */
export async function expectClosedBeforeLeaving(wrapper: VueWrapper, window: Component, close: () => unknown): Promise<void> {
  const modal = wrapper.findComponent(window).findComponent({ name: 'IonModal' });
  expect(modal.exists(), 'the window is open').toBe(true);
  await close();
  await afterIonic();
  expect(modal.emitted('didDismiss'), 'Ionic closed the window before it left the page').toHaveLength(1);
  expect(wrapper.findComponent(window).exists(), 'the window left the page once closed').toBe(false);
}
