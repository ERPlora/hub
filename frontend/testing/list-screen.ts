// A list screen of the Hub mounted as the tests of the record it opens in a window need it (`record-window.ts`): with
// the first page of its live list answered, and the address of a link to one of its records.
import type { Component } from 'vue';

import { page } from '../../base/frontend/__tests__/mount-in-shell';

/** What an app's test helper (`mountSale`, `mountService`…) gives back, as far as this needs it. */
interface Mounted {
  live: () => Promise<unknown>;
  result: (operation: never, data: unknown) => Promise<unknown>;
}

export interface ListScreen {
  page: Component;
  path: string;
  /** The screen's live list, answered with `rows`. */
  list: string;
  rows: readonly unknown[];
}

export function onItsList<Options extends object, M extends Mounted>(
  mountApp: (component: Component, options: Options & { path: string }) => Promise<M>,
  screen: ListScreen,
): { mount: (options: Options) => Promise<M>; link: (id: string) => string } {
  return {
    mount: async (options) => {
      const m = await mountApp(screen.page, { path: screen.path, ...options });
      await m.live();
      await m.result(screen.list as never, page([...screen.rows]));
      return m;
    },
    link: (id) => `${screen.path}?open=${id}&modal=record`,
  };
}
