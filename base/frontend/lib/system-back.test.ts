// BASE-F05 — Android's Back button on the installed app (ported from the old hub's
// `apps/web/src/router/back-closes-overlay.ts` and its test).
//
// On the installed app Tauri's Android activity turns the system Back into `webView.goBack()` — but ONLY while nobody
// listens to its `back-button` event. Nobody in the Hub did: an app opened cold (a link, a reload) CLOSED the app on
// Back, and with a sheet, a modal or the menu open the router took the screen away with them. Android — and every POS
// on it — does the opposite: Back dismisses what is open on top FIRST, and only the start screen leaves the app.
//
// The contract pinned here, in system-back.unsaved.test.ts and in system-back.button.test.ts:
//   1. `closeTopmostLayer`: a presented Ionic overlay is dismissed (role `backdrop`, as Ionic's own hardware back); one
//      that cannot be dismissed HOLDS the press, and so does a window with unsaved changes, which asks first and
//      closes only on «Discard changes» (hub#1015); inline-hidden overlays and toasts do not count; then an open
//      `ion-menu`; then the mounted app, through the cancelable `erplora:back` (`preventDefault()` = "I closed one");
//   2. `installSystemBackButton`, with nothing open: on Home, out of the app (`leave_app`), as the system Back would;
//      while one screen gives way to another, nothing; else the screen's own Back (the topbar's, on every screen but
//      Home), and Home on a screen without one;
//   3. it never cancels a navigation (rv-2042), and outside the installed app it registers nothing and never throws;
//   4. the listener goes when the page goes (Tauri keeps listeners across page loads) or when the shell lets go.
import { describe, expect, it, vi } from 'vitest';

import { SHELL_BACK_EVENT } from '@erplora/ui/shell';

import { closeTopmostLayer, overlayOnTop, screenBack } from './system-back';
import { type FakeMenu, freshEachTest, openMenu, presentOverlay, screen } from '../__tests__/system-back-layers';

freshEachTest();

describe('closeTopmostLayer', () => {
  it('dismisses a presented Ionic modal', async () => {
    const modal = presentOverlay('ion-modal');

    await expect(closeTopmostLayer(document, window)).resolves.toBe('closed');
    expect(modal.dismiss).toHaveBeenCalledWith(undefined, 'backdrop');
  });

  it('closes only the TOPMOST overlay, one per press', async () => {
    const below = presentOverlay('ion-modal');
    const top = presentOverlay('ion-alert');

    await expect(closeTopmostLayer(document, window)).resolves.toBe('closed');
    expect(top.dismiss).toHaveBeenCalledTimes(1);
    expect(below.dismiss).not.toHaveBeenCalled();
  });

  it('an overlay that cannot be dismissed holds the press', async () => {
    const loading = presentOverlay('ion-loading', { backdropDismiss: false });

    await expect(closeTopmostLayer(document, window)).resolves.toBe('held');
    expect(loading.dismiss).not.toHaveBeenCalled();
  });

  it('an inline overlay that is NOT presented does not count', async () => {
    const idle = presentOverlay('ion-modal', { hidden: true });

    await expect(closeTopmostLayer(document, window)).resolves.toBe('none');
    expect(idle.dismiss).not.toHaveBeenCalled();
  });

  it('a toast on screen never holds the press, nor does the press take it away', async () => {
    const toast = document.body.appendChild(Object.assign(document.createElement('div'), { role: 'status', tabIndex: 0 }));
    toast.dataset.testid = 'toast';
    await expect(closeTopmostLayer(document, window)).resolves.toBe('none');
    expect(toast.isConnected).toBe(true);
  });

  it('closes an open side menu', async () => {
    const menu = openMenu();

    await expect(closeTopmostLayer(document, window)).resolves.toBe('closed');
    expect(menu.close).toHaveBeenCalledTimes(1);
  });

  it('a drawer still sliding in holds the press: nothing moves under it (Ionic ignores a close mid-slide)', async () => {
    const menu = openMenu({ sliding: true });

    await expect(closeTopmostLayer(document, window)).resolves.toBe('held');
    expect(menu.close).not.toHaveBeenCalled();
  });

  it('a menu that is neither open nor shown (pinned beside the content, or closed) does not count', async () => {
    const menu = document.createElement('ion-menu') as unknown as FakeMenu;
    menu.isOpen = async () => false;
    menu.close = vi.fn(async () => true);
    document.body.appendChild(menu);

    await expect(closeTopmostLayer(document, window)).resolves.toBe('none');
    expect(menu.close).not.toHaveBeenCalled();
  });

  it('asks the app with a CANCELABLE `erplora:back`; `preventDefault()` means it closed something', async () => {
    let sheetOpen = true;
    let seen: Event | undefined;
    const onBack = (event: Event) => {
      seen = event;
      if (!sheetOpen) return;
      sheetOpen = false;
      event.preventDefault();
    };
    window.addEventListener(SHELL_BACK_EVENT, onBack);
    try {
      await expect(closeTopmostLayer(document, window)).resolves.toBe('closed');
      expect(seen?.cancelable).toBe(true);
      expect(sheetOpen).toBe(false);
      // Nothing left open in the app.
      await expect(closeTopmostLayer(document, window)).resolves.toBe('none');
    } finally {
      window.removeEventListener(SHELL_BACK_EVENT, onBack);
    }
  });
});

describe('screenBack — the Back of the screen on view', () => {
  it('is the topbar\'s Back of a detail view', () => {
    const back = screen({ back: true });

    expect(screenBack(document)).toBe(back);
  });

  it('the root of an app has none', () => {
    screen();

    expect(screenBack(document)).toBeNull();
  });

  it('a screen left behind in the outlet does not count', () => {
    screen({ back: true, hidden: true });
    screen();

    expect(screenBack(document)).toBeNull();
  });
});

describe('overlayOnTop — a dialog or a menu of options open over the screen', () => {
  it('is an Ionic overlay that is presented, not one parked hidden', () => {
    expect(overlayOnTop()).toBe(false);
    presentOverlay('ion-popover', { hidden: true });
    expect(overlayOnTop()).toBe(false);
    presentOverlay('ion-modal');
    expect(overlayOnTop()).toBe(true);
  });
});
