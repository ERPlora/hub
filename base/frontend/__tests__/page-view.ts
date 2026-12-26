// A page that Ionic's router outlet keeps mounted under another screen. The outlet tells the page's own component, and
// no other, that it left the view and that it is on view again, through the hooks its `onIonView…` calls leave on it.
import type { VueWrapper } from '@vue/test-utils';

type Hooks = Record<string, (() => void)[] | undefined>;

function fire(page: VueWrapper, hook: string): void {
  for (const run of (page.vm as unknown as Hooks)[hook] ?? []) run();
}

/** `ionViewDidLeave` on `page`, once another screen has slid over it. */
export const pageLeft = (page: VueWrapper): void => fire(page, 'onIonViewDidLeave');

/** `ionViewWillEnter` on `page`, as it comes back on view. */
export const pageEnters = (page: VueWrapper): void => fire(page, 'onIonViewWillEnter');
