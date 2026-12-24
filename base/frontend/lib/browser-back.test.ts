// BASE-F05 — the browser's Back (Chrome's on an Android tablet) with a window open on top (hub#3912): the screen stays and
// the window closes, as the installed app's Back does; one holding what the person typed asks «Discard changes?» first. The
// same Back closes a layer the screen draws itself, like the till's check drawer on a phone (hub#3990).
import { type SystemBackOptions, useSystemBack } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, type EffectScope, shallowRef } from 'vue';
import { createMemoryHistory, createRouter, type Router, type RouterHistory } from 'vue-router';

import type { FakeOverlay } from '../__tests__/system-back-layers';
import { installBrowserBack } from './browser-back';
import { gated } from './history-gate';
import { type BackOutcome, holdUnsavedChanges } from './system-back';

const screens = ['/home', '/service/categories', '/service/packages'];

/** A router on the categories, Home behind it in the history. */
async function onCategories(): Promise<Router> {
  const router = createRouter({ history: gated(createMemoryHistory()), routes: screens.map((path) => ({ path, component: { render: () => null } })) });
  // Kept before the guard watches the page's own steps.
  const { history } = router.options;
  historyGo.set(router, history.go.bind(history));
  await router.push('/home');
  await router.push('/service/categories');
  return router;
}

/** Back or Forward, as the browser's own buttons give them, once the router settled what it does. */
async function traverse(router: Router, step: () => void): Promise<void> {
  step();
  await vi.waitFor(() => expect(router.options.history.location).toBe(router.currentRoute.value.fullPath));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

const historyGo = new WeakMap<Router, RouterHistory['go']>();
/** The browser's own Back button: the history moves with nobody on the page asking for it. */
const historyBack = (router: Router) => historyGo.get(router)!(-1);
/** The browser's own Forward button. */
const historyForward = (router: Router) => historyGo.get(router)!(1);

describe('hub#3912 — the browser\'s Back with a window open', () => {
  let router: Router;
  let stop: () => void;
  let outcome: BackOutcome;
  const closeTop = vi.fn(() => outcome);

  beforeEach(async () => {
    outcome = 'none';
    closeTop.mockClear();
    router = await onCategories();
    stop = installBrowserBack(router, { closeTop });
  });

  afterEach(() => stop());

  const onScreen = () => router.currentRoute.value.path;
  const personBack = () => traverse(router, () => historyBack(router));

  it.each(['closed', 'held'] as const)('a window on top (%s): the screen stays, with its address', async (result) => {
    outcome = result;

    await personBack();

    expect(closeTop).toHaveBeenCalledTimes(1);
    expect(onScreen()).toBe('/service/categories');
    expect(router.options.history.location).toBe('/service/categories');
  });

  it('with nothing open goes back as always', async () => {
    await personBack();

    expect(closeTop).toHaveBeenCalledTimes(1);
    expect(onScreen()).toBe('/home');
  });

  it('a step back the page itself takes is not the browser\'s Back: no window closes, and it goes through', async () => {
    outcome = 'closed';

    await traverse(router, () => router.back());

    expect(closeTop).not.toHaveBeenCalled();
    expect(onScreen()).toBe('/home');
  });

  it('a way forward from inside the window is not a Back: it goes where it says', async () => {
    outcome = 'closed';

    await router.push('/service/packages');

    expect(closeTop).not.toHaveBeenCalled();
    expect(onScreen()).toBe('/service/packages');
  });

  it('Forward is not a Back either', async () => {
    await personBack();
    outcome = 'closed';

    await traverse(router, () => historyForward(router));

    expect(closeTop).toHaveBeenCalledTimes(1);
    expect(onScreen()).toBe('/service/categories');
  });

  it('a Back the screen itself turned down is forgotten: the next way forward is not taken for it', async () => {
    stop();
    let keepsTheScreen = true;
    const letGoOfTheScreen = router.beforeEach(() => !keepsTheScreen);
    stop = installBrowserBack(router, { closeTop });
    await personBack();
    expect(onScreen()).toBe('/service/categories');
    keepsTheScreen = false;
    outcome = 'closed';
    closeTop.mockClear();

    await router.push('/service/packages');

    letGoOfTheScreen();
    expect(closeTop).not.toHaveBeenCalled();
    expect(onScreen()).toBe('/service/packages');
  });

  it('once let go, Back is a plain navigation again', async () => {
    outcome = 'closed';
    stop();

    await personBack();

    expect(closeTop).not.toHaveBeenCalled();
    expect(onScreen()).toBe('/home');
  });
});

// The windows live in a document of their own: in the page's, Ionic (registered in these tests) takes a fake overlay for
// one of its own as soon as it is added, and parks it hidden.
describe('hub#3912 — which window takes the browser\'s Back', () => {
  let doc: Document;
  let router: Router;
  let stop: () => void;
  const letGoes: (() => void)[] = [];

  beforeEach(async () => {
    doc = document.implementation.createHTMLDocument();
    router = await onCategories();
    stop = installBrowserBack(router, { doc });
  });

  afterEach(() => {
    stop();
    letGoes.splice(0).forEach((letGo) => letGo());
  });

  /** An Ionic overlay presented in `doc`, as `presentOverlay` fakes one. */
  function present(tag: string): FakeOverlay {
    const el = doc.createElement(tag) as FakeOverlay;
    el.overlayIndex = 1;
    el.backdropDismiss = true;
    el.dismiss = vi.fn(async () => true);
    doc.body.appendChild(el);
    return el;
  }
  const ionic = (overlay: Element, event: 'willDismiss' | 'willPresent') =>
    overlay.dispatchEvent(new CustomEvent(event, { bubbles: true, composed: true }));

  const pressBack = () => traverse(router, () => historyBack(router));
  /** The step back a window takes when it closes by its own way. */
  const ownStepBack = () => traverse(router, () => router.back());
  const onScreen = () => router.currentRoute.value.path;

  it('the window on top closes and the screen stays', async () => {
    const modal = present('ion-modal');

    await pressBack();

    expect(modal.dismiss).toHaveBeenCalledWith(undefined, 'backdrop');
    expect(onScreen()).toBe('/service/categories');
  });

  it('one holding what the person typed asks first, stays open, and the screen stays', async () => {
    const modal = present('ion-modal');
    const fields = modal.appendChild(doc.createElement('div'));
    const confirmDiscard = vi.fn(async () => false);
    letGoes.push(holdUnsavedChanges({ inside: () => fields, dirty: () => true, confirmDiscard }));

    await pressBack();

    expect(confirmDiscard).toHaveBeenCalledTimes(1);
    expect(modal.dismiss).not.toHaveBeenCalled();
    expect(onScreen()).toBe('/service/categories');
  });

  it('a window already closing lets the Back through: it is the window taking its own step back', async () => {
    const modal = present('ion-modal');
    ionic(modal, 'willDismiss');

    await ownStepBack();

    expect(modal.dismiss).not.toHaveBeenCalled();
    expect(onScreen()).toBe('/home');
  });

  it('a window closing over another takes its own step back: it goes through, and the window under it stays', async () => {
    // The file picker's sheet over a product's window, closed by the option the person tapped.
    const below = present('ion-modal');
    const sheet = present('ion-modal');
    ionic(sheet, 'willDismiss');

    await ownStepBack();

    expect(below.dismiss).not.toHaveBeenCalled();
    expect(sheet.dismiss).not.toHaveBeenCalled();
    expect(onScreen()).toBe('/home');
  });

  it('a window that has already closed over another takes its own step back: the window under it stays', async () => {
    // The Hub's files window over a product's window, closed by a tap outside: its step comes once it is gone.
    const below = present('ion-modal');

    await ownStepBack();

    expect(below.dismiss).not.toHaveBeenCalled();
    expect(onScreen()).toBe('/home');
  });

  it('the window under one that is closing takes it', async () => {
    const below = present('ion-modal');
    const closing = present('ion-popover');
    ionic(closing, 'willDismiss');

    await pressBack();

    expect(below.dismiss).toHaveBeenCalledTimes(1);
    expect(closing.dismiss).not.toHaveBeenCalled();
    expect(onScreen()).toBe('/service/categories');
  });

  it('a window opened again after closing takes the Back again', async () => {
    const modal = present('ion-modal');
    ionic(modal, 'willDismiss');
    ionic(modal, 'willPresent');

    await pressBack();

    expect(modal.dismiss).toHaveBeenCalledTimes(1);
    expect(onScreen()).toBe('/service/categories');
  });
});

// A layer drawn by the screen itself, no Ionic window: the till's check drawer on a phone, «Open checks».
describe('hub#3990 — the browser\'s Back with a layer of the screen open', () => {
  let router: Router;
  let stop: () => void;
  const scopes: EffectScope[] = [];

  beforeEach(async () => {
    router = await onCategories();
    stop = installBrowserBack(router);
  });

  afterEach(() => {
    stop();
    scopes.splice(0).forEach((scope) => scope.stop());
  });

  function openLayer(options?: SystemBackOptions) {
    const open = shallowRef(true);
    const scope = effectScope();
    scope.run(() => useSystemBack(open, () => (open.value = false), options));
    scopes.push(scope);
    return open;
  }
  const onScreen = () => router.currentRoute.value.path;
  const pageBack = () => traverse(router, () => router.back());
  const personBack = () => traverse(router, () => historyBack(router));

  it('closes one layer per press, the topmost first, and the screen stays; then it goes back as always', async () => {
    const drawer = openLayer();
    const checks = openLayer();

    await personBack();
    expect([drawer.value, checks.value]).toEqual([true, false]);
    expect(onScreen()).toBe('/service/categories');

    await personBack();
    expect(drawer.value).toBe(false);
    expect(onScreen()).toBe('/service/categories');

    await personBack();
    expect(onScreen()).toBe('/home');
  });

  it('a layer the browser\'s Back is not for stays open and the Back goes through', async () => {
    const panel = openLayer({ browser: false });

    await personBack();

    expect(panel.value).toBe(true);
    expect(onScreen()).toBe('/home');
  });

  it('a step back the page itself takes (the topbar\'s arrow) leaves the screen, the layer open or not', async () => {
    const drawer = openLayer();

    await pageBack();

    expect(drawer.value).toBe(true);
    expect(onScreen()).toBe('/home');
  });

  it('after a step of the page\'s own, the person\'s Back closes the layer again', async () => {
    await router.push('/service/packages');
    await pageBack();
    expect(onScreen()).toBe('/service/categories');
    const drawer = openLayer();

    await personBack();

    expect(drawer.value).toBe(false);
    expect(onScreen()).toBe('/service/categories');
  });

  it('a window over the layer closes first', async () => {
    stop();
    let outcome: BackOutcome = 'closed';
    stop = installBrowserBack(router, { closeTop: () => outcome });
    const drawer = openLayer();

    await personBack();
    expect(drawer.value).toBe(true);
    outcome = 'none';

    await personBack();
    expect(drawer.value).toBe(false);
    expect(onScreen()).toBe('/service/categories');
  });

  it('once let go, the layer no longer takes the Back', async () => {
    const drawer = openLayer();
    stop();

    await personBack();

    expect(drawer.value).toBe(true);
    expect(onScreen()).toBe('/home');
  });
});

// The browser takes a step a moment after it is asked for. A window that closes on the person's Back and has a step of
// its own in the address (the file picker's sheet) takes it back at once, while the turned down step is still on its way.
describe('a window that closes on Back and takes its own step back', () => {
  it('its step waits for the browser to be back on the screen, and ends on the page under the window', async () => {
    const history = gated(createMemoryHistory());
    const router = createRouter({ history, routes: screens.map((path) => ({ path, component: { render: () => null } })) });
    const jump = history.go.bind(history);
    const steps: string[] = [];
    let travelling = 0;
    history.go = (delta, triggerListeners) => {
      steps.push(`${delta}${travelling ? ' while another travels' : ''}`);
      travelling++;
      setTimeout(() => {
        travelling--;
        jump(delta, triggerListeners);
        window.dispatchEvent(new Event('popstate'));
      }, 0);
    };
    await router.push('/home');
    await router.push('/service/categories');
    await router.push({ path: '/service/categories', query: { attach: '1' } });
    let open = true;
    const stop = installBrowserBack(router, {
      closeTop: () => {
        if (!open) return 'none';
        open = false;
        queueMicrotask(() => router.back());
        return 'closed';
      },
    });

    jump(-1);

    await vi.waitFor(() => expect(steps).toHaveLength(2));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(steps).toEqual(['1', '-1']);
    expect(router.currentRoute.value.fullPath).toBe('/service/categories');
    expect(history.location).toBe('/service/categories');
    stop();
  });
});
