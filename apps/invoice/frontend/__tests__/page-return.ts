// A sheet left for another screen and opened again: Ionic keeps its page mounted, hidden, and shows that same one. Fires
// the view hooks as its router outlet does, on the public instance of the page's component.
import type { VueWrapper } from '@vue/test-utils';

type Hooks = Record<string, (() => void)[] | undefined>;

function fire(page: VueWrapper, hook: string): void {
  for (const run of (page.vm as unknown as Hooks)[hook] ?? []) run();
}

export const leave = (page: VueWrapper): void => fire(page, 'onIonViewDidLeave');
export const comeBack = (page: VueWrapper): void => fire(page, 'onIonViewWillEnter');

export function leaveAndReturn(page: VueWrapper): void {
  leave(page);
  comeBack(page);
}
