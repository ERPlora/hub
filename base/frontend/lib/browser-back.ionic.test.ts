// BASE-F05 — the page's own step on the first page of a visit (`back-step.ts`), as Ionic's router counts the history
// (hub#4859). Ionic finds the screen of an entry by how far it is from the first one, so a step it never heard of left
// every screen after it one place off: after two Backs it still took the screen left behind for the one on view, did
// not let it go, and the next time that screen opened it stayed hidden under the other one.
import { createShellRouter, createShellSession, type SessionMe } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, inject, ref } from 'vue';
import { createWebHistory, type Router } from 'vue-router';

import { installBrowserBack } from './browser-back';
import { gated } from './history-gate';

const SCREENS = ['/', '/sale/pos', '/table/floor', '/reservation/list'];

interface NavManager {
  getCurrentRouteInfo: () => { pathname: string };
  canGoBack: (deep?: number) => boolean;
}

const me: SessionMe = { user: { id: 'u1', label: 'Ana' }, permissions: [], menu: [], apps: [], language: 'en' };

describe('the first page’s own step, in Ionic’s count of the history', () => {
  let router: Router;
  let nav: NavManager;
  let doc: Document;
  let stop: () => void;
  const leave = vi.fn();

  beforeEach(async () => {
    window.history.replaceState(null, '', '/');
    router = createShellRouter(
      SCREENS.map((path) => ({ path, component: { render: () => null } })),
      { session: createShellSession(ref(me), ref('live')), history: gated(createWebHistory()) },
    );
    const app = createApp({ render: () => null });
    app.use(router);
    await router.isReady();
    nav = app.runWithContext(() => inject('navManager')) as NavManager;
    doc = document.implementation.createHTMLDocument();
    stop = installBrowserBack(router, { doc, leave });
  });
  afterEach(() => stop());

  /** «My apps» opened over the page and one of its apps chosen: the sheet goes as the app's screen comes. */
  async function fromMyApps(path: string): Promise<void> {
    const sheet = doc.createElement('ion-modal');
    doc.body.append(sheet);
    sheet.dispatchEvent(new CustomEvent('willPresent', { bubbles: true }));
    sheet.dispatchEvent(new CustomEvent('willDismiss', { bubbles: true }));
    sheet.remove();
    await router.push(path);
  }

  /** The browser's own Back, once the router has settled on where it took the page. */
  async function browserBack(to: string): Promise<void> {
    window.history.back();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(to));
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  it('after two Backs, Ionic is on the screen the browser is on, and opening the one it left shows it', async () => {
    await fromMyApps('/sale/pos');
    // The topbar's arrow asks Ionic: the first page is one screen behind, and nothing more.
    expect([nav.canGoBack(1), nav.canGoBack(2)]).toEqual([true, false]);
    await fromMyApps('/table/floor');
    await fromMyApps('/reservation/list');

    await browserBack('/table/floor');
    expect(nav.getCurrentRouteInfo().pathname).toBe('/table/floor');
    await browserBack('/sale/pos');
    expect(nav.getCurrentRouteInfo().pathname).toBe('/sale/pos');

    await fromMyApps('/table/floor');
    expect(nav.getCurrentRouteInfo().pathname).toBe('/table/floor');
    expect(leave).not.toHaveBeenCalled();
  });

  it('back on the first page, Ionic is on it, and the next Back leaves the visit in one press', async () => {
    await fromMyApps('/sale/pos');
    await browserBack('/');
    expect(nav.getCurrentRouteInfo().pathname).toBe('/');

    window.history.back();
    await vi.waitFor(() => expect(leave).toHaveBeenCalledTimes(1));
  });
});
