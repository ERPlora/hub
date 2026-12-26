// A page that Ionic's router outlet keeps mounted under another screen. The outlet tells the page's own component, and
// no other, that it left the view and that it is on view again, through the hooks its `onIonView…` calls leave on it.
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import type { VueWrapper } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { type Component, defineComponent, h } from 'vue';
import type { Router } from 'vue-router';

import { settle } from './mount-in-shell';

type Hooks = Record<string, (() => void)[] | undefined>;

function fire(page: VueWrapper, hook: string): void {
  for (const run of (page.vm as unknown as Hooks)[hook] ?? []) run();
}

/** `page` as the outlet renders it, to mount in a test: a part inside the page that follows it (`followPage` of
 *  @erplora/ui/sdk, as `useSettingsForm` and `useLive` do) hears the page's view hooks, as in the app. The page's own
 *  wrapper is `wrapper.findComponent(page)`. */
export function inOutlet(page: Component): Component {
  return defineComponent({ name: 'IonRouterOutlet', inheritAttrs: false, setup: (_props, { attrs }) => () => h(page, attrs) });
}

/** `ionViewWillLeave` on `page`, as another screen starts sliding over it. */
export const pageLeaving = (page: VueWrapper): void => fire(page, 'onIonViewWillLeave');

/** `ionViewDidLeave` on `page`, once another screen has slid over it. */
export const pageLeft = (page: VueWrapper): void => fire(page, 'onIonViewDidLeave');

/** `ionViewWillEnter` on `page`, as it comes back on view. */
export const pageEnters = (page: VueWrapper): void => fire(page, 'onIonViewWillEnter');

/** A screen that asks «Discard changes?» before it is left, opened at its address. */
export interface DiscardingScreen {
  wrapper: VueWrapper;
  router: Router;
  /** Makes a change that leaving the screen asks about. */
  change: () => Promise<unknown>;
  /** What the screen shows where the change is made. */
  shown: () => unknown;
  /** The address it is opened at again, when it is not the one it was left at. */
  back?: string;
  /** Answers what the screen reads again once it is back on view. */
  returned?: () => Promise<unknown>;
}

/** The test every screen that asks «Discard changes?» passes: Ionic keeps it mounted under the screen opened over it
 *  (from «My apps», a link) and shows that same page when its address is opened again, so what was discarded on the way
 *  out goes once it is out of sight. Ionic tells it that it is on view again before or after its address is back. */
export function itReleasesOnLeave(open: () => Promise<DiscardingScreen>, name = 'left with its changes discarded, opened again as saved'): void {
  it.each([false, true])(`${name} (on view again before its address: %s)`, async (enterFirst) => {
    const screen = await open();
    const holds = () => unsavedOn(screen.wrapper.findComponent(AppPage).element);
    const saved = screen.shown();
    const back = screen.back ?? screen.router.currentRoute.value.fullPath;
    await screen.change();
    await settle();
    expect(screen.shown(), 'the change is on screen').not.toEqual(saved);
    expect(holds(), 'the change asks before leaving').toBe(true);

    await screen.router.push('/tax/settings');
    pageLeaving(screen.wrapper);
    await settle();
    pageLeft(screen.wrapper);
    await settle();
    if (enterFirst) pageEnters(screen.wrapper);
    await screen.router.push(back);
    await settle();
    if (!enterFirst) pageEnters(screen.wrapper);
    await settle();
    await screen.returned?.();
    await settle();

    expect(screen.shown(), 'what was discarded is gone').toEqual(saved);
    expect(holds(), 'nothing left to ask about').toBe(false);
  });
}
