// BASE-F05 — the browser's Back on the first page of a visit, with something open on top (hub#4096): a QR, a bookmark, a
// link of another site. Nothing of the Hub is behind it in the history, so that Back would leave without the router
// hearing of it. While something opens there, the page has a step of its own in the history for the Back to undo.
import { useSystemBack } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, type EffectScope, shallowRef } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import { installBrowserBack } from './browser-back';
import { gated } from './history-gate';

const TABLE = '/p/a/order/1';
const routes = [TABLE, '/sale/pos', '/'].map((path) => ({ path, component: { render: () => null } }));

describe('the first page of a visit', () => {
  let router: Router;
  let doc: Document;
  let stop: () => void;
  let back: () => Promise<void>;
  const leave = vi.fn();
  const scopes: EffectScope[] = [];

  async function visit(state: Record<string, unknown> = {}): Promise<void> {
    router = createRouter({ history: gated(createMemoryHistory()), routes });
    const { history } = router.options;
    const go = history.go.bind(history);
    back = async () => {
      go(-1);
      await vi.waitFor(() => expect(history.location).toBe(router.currentRoute.value.fullPath));
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    // The browser's history says so of the first entry a page writes.
    await router.push({ path: TABLE, state: { back: null, ...state } });
    doc = document.implementation.createHTMLDocument();
    stop = installBrowserBack(router, { doc, leave });
  }

  beforeEach(async () => {
    leave.mockClear();
    await visit();
  });
  afterEach(() => {
    stop();
    scopes.splice(0).forEach((scope) => scope.stop());
  });

  const added = () => Boolean((router.options.history.state as { backStep?: boolean }).backStep);

  function openLayer() {
    const open = shallowRef(true);
    const scope = effectScope();
    scope.run(() => useSystemBack(open, () => (open.value = false)));
    scopes.push(scope);
    return open;
  }

  /** An Ionic window opened over the page, which goes as soon as it is told to. */
  function openWindow(tag = 'ion-modal') {
    const el = Object.assign(doc.createElement(tag), { overlayIndex: 1, backdropDismiss: true, dismiss: vi.fn(async () => el.remove()) });
    doc.body.append(el);
    el.dispatchEvent(new CustomEvent('willPresent', { bubbles: true }));
    return el;
  }

  it('Back closes the window and the page stays; the next one leaves the visit in one press', async () => {
    const sheet = openWindow();
    expect(added()).toBe(true);

    await back();
    expect(sheet.dismiss).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.path).toBe(TABLE);
    expect(leave).not.toHaveBeenCalled();

    await back();
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('so it does with a layer the screen draws itself', async () => {
    const drawer = openLayer();
    expect(added()).toBe(true);

    await back();
    expect(drawer.value).toBe(false);
    expect(leave).not.toHaveBeenCalled();
  });

  it('one after another, the page adds a single step', async () => {
    const { history } = router.options;
    const push = vi.spyOn(history, 'push');
    openWindow().remove();
    openWindow('ion-popover');
    openLayer();
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('a notice that only shows (a toast) adds none', () => {
    openWindow('ion-toast');
    expect(added()).toBe(false);
  });

  it('Back closes the side menu', async () => {
    const menu = Object.assign(doc.createElement('ion-menu'), { close: vi.fn(async () => true) });
    menu.className = 'show-menu';
    doc.body.append(menu);
    menu.dispatchEvent(new CustomEvent('ionWillOpen', { bubbles: true }));

    await back();
    expect(menu.close).toHaveBeenCalledTimes(1);
    expect(leave).not.toHaveBeenCalled();
  });

  it('a sheet over the window takes its own step back: the window stays, and the next Back closes it', async () => {
    // The file picker's, on a product's window: its entry goes over the page's step.
    const below = openWindow();
    await router.push({ path: TABLE, query: { sheet: 'files' } });

    router.back();
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe(TABLE));
    expect(below.dismiss).not.toHaveBeenCalled();
    expect(leave).not.toHaveBeenCalled();

    await back();
    expect(below.dismiss).toHaveBeenCalledTimes(1);
    expect(leave).not.toHaveBeenCalled();
  });

  it('from another screen opened since, Back returns to the page and does not leave it', async () => {
    openWindow().remove();
    await router.push('/sale/pos');

    await back();
    expect(router.currentRoute.value.path).toBe(TABLE);
    expect(leave).not.toHaveBeenCalled();

    await back();
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('once back on the page itself, a screen opened from it is one press away, as always', async () => {
    openWindow().remove();
    await back();
    leave.mockClear();
    await router.push('/sale/pos');

    await back();
    expect(router.currentRoute.value.path).toBe(TABLE);
    expect(leave).not.toHaveBeenCalled();
  });

  // A window its address opened (`?modal=`) takes itself out of the address as it closes, on the step: the entry under
  // the step still has it, and would open the window again on every press.
  it('a window the address opened, closed since, is not opened again on the way out', async () => {
    await router.replace({ path: TABLE, query: { modal: 'new' }, state: { back: null } });
    openWindow().remove();
    // The browser's history keeps what the entry had.
    await router.replace({ path: TABLE, state: { back: null, backStep: true } });

    await back();
    expect(router.currentRoute.value.fullPath).toBe(TABLE);
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('Forward from the step goes to the screen opened since, and does not leave', async () => {
    openWindow().remove();
    await router.push('/sale/pos');
    await back();
    leave.mockClear();

    router.options.history.go(1);
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/sale/pos'));
    expect(leave).not.toHaveBeenCalled();
  });

  it('reloaded on its step, the page knows it and still leaves in one press', async () => {
    openWindow().remove();
    stop();
    stop = installBrowserBack(router, { doc, leave });

    await back();
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('a screen with another of the Hub behind it adds no step', async () => {
    stop();
    await visit({ back: '/' });
    openWindow();
    expect(added()).toBe(false);
  });

  it('once let go, nothing is added', () => {
    stop();
    openWindow();
    openLayer();
    expect(added()).toBe(false);
  });
});
