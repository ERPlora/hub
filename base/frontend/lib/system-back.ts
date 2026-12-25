// Android's Back button on the installed app (BASE-F05; ported from the old hub's
// `apps/web/src/router/back-closes-overlay.ts`): it closes what is open on top BEFORE it leaves the
// screen, and only Home leaves the app.
//
// On the installed Android app, Tauri's activity turns the system Back into `webView.goBack()` — but only while nobody
// listens to its `back-button` event. With nobody listening, an app opened cold (a link, a reload) closed the app on
// Back, and the router slid the screen away taking the «My apps» sheet, a modal or the side menu with it. Android's
// rule — and what every POS on it does (Square, Loyverse) — is the opposite: Back dismisses the topmost layer first,
// then goes up, and only the start screen leaves the app.
//
// So base TAKES the button (`installSystemBackButton`). The browser's own Back (Chrome's on an Android tablet) closes the
// same windows, the drawer and the screens' own layers through `browser-back.ts`, with layers 1 to 3 below.
//
// A press, topmost first:
//   1. a presented Ionic overlay in the document (modal, alert, popover, action sheet, loading) — dismissed with role
//      `backdrop` like Ionic's own hardware back; one that cannot be dismissed (`backdropDismiss: false`) HOLDS it, and
//      so does a window holding what the person typed and has not saved, which asks first (`holdUnsavedChanges`,
//      hub#1015: «Keep editing» or «Discard changes»; a second Back closes that question, i.e. keeps editing) and,
//      on «Discard changes», is closed as who already asked (role `handler`): its FormModal, which asks the same
//      question on its own ways out (`canDismiss`, hub#1023), is not asked twice;
//   2. an open `ion-menu` (the drawer); one still sliding in or out HOLDS the press (Ionic ignores a close mid-slide,
//      and the screen must not move under it);
//   3. the mounted app, through the `erplora:back` contract below;
//   and with nothing open:
//   4. on Home, out of the app (`leave_app`), what the system Back does on a start screen, also while the screen it
//      came from is still leaving;
//   5. while one screen still gives way to another (both on view), nothing: the press holds, as on a sliding drawer;
//   6. the screen's own Back, the topbar's, on every screen but Home (from the root of an app it goes Home);
//   7. on a screen without that Back (one with its own frame), Home.
//
// APP CONTRACT — `erplora:back`. An app may draw a sheet of its own (not an Ionic overlay) that the shell cannot see
// nor close. On every Back the shell dispatches a cancelable `erplora:back` on `window`. An app with something open
// closes its TOPMOST layer synchronously and calls `event.preventDefault()`: the shell then keeps the screen. An app
// with nothing open ignores it. A layer answers it with `useSystemBack` of @erplora/ui.
import { askSystemBack, nativeBridge } from '@erplora/ui/shell';

/** `closed`: a layer was dismissed · `held`: one refuses to close · `none`: nothing was open. */
export type BackOutcome = 'closed' | 'held' | 'none';

/** Ionic's own overlay list (`getOverlays` in @ionic/core) minus the toast, which never blocks. */
export const IONIC_OVERLAYS = 'ion-alert,ion-action-sheet,ion-loading,ion-modal,ion-picker-legacy,ion-popover';

/** The screens on view: one, or two while one gives way to the other. */
const SCREENS_ON_VIEW = 'ion-router-outlet > .ion-page:not(.ion-page-hidden)';

/** The topbar's Back of the screen on view: AppTopbar paints it on every screen but Home. */
const SCREEN_BACK = `${SCREENS_ON_VIEW} ion-header.app-topbar [data-testid="topbar-back"]`;

/** The plugin event Tauri's `onBackButtonPress` listens to (`@tauri-apps/api/app`), through the bridge. */
const BACK_BUTTON = ['app', 'back-button'] as const;

/** Our Android plugin's way out, used on Home with nothing to close. */
const LEAVE_APP = 'plugin:erplora-android|leave_app';

type IonicOverlay = HTMLElement & {
  overlayIndex?: number;
  backdropDismiss?: boolean;
  dismiss: (data?: unknown, role?: string) => Promise<boolean>;
};
type IonicMenu = HTMLElement & { isOpen?: () => Promise<boolean>; close?: () => Promise<boolean> };

function topmostPresentedOverlay(doc: Document, counts: (overlay: Element) => boolean): IonicOverlay | undefined {
  // Same test as Ionic's `getPresentedOverlay`: registered (`overlayIndex > 0`) and not an inline overlay parked
  // hidden. Document order is presentation order, so the last one is on top.
  const presented = Array.from(doc.querySelectorAll<IonicOverlay>(IONIC_OVERLAYS)).filter(
    (overlay) => (overlay.overlayIndex ?? 0) > 0 && !overlay.classList.contains('overlay-hidden') && counts(overlay),
  );
  return presented[presented.length - 1];
}

/** Whether an Ionic overlay (a dialog, a menu of options) is open over the screen: a key pressed there is its own. */
export function overlayOnTop(doc: Document = document): boolean {
  return topmostPresentedOverlay(doc, () => true) !== undefined;
}

/** Ionic's class on a drawer that is showing: open, or sliding in or out (never the menu pinned beside the content). */
const MENU_SHOWN = 'show-menu';

/** Closes the drawer if it shows, without waiting to know whether it is still sliding (layer 2, the browser's Back). */
export function closeShownMenu(doc: Document = document): BackOutcome {
  const menu = Array.from(doc.querySelectorAll<IonicMenu>('ion-menu')).find((one) => one.classList.contains(MENU_SHOWN));
  if (!menu) return 'none';
  void menu.close?.();
  return 'closed';
}

async function shownMenu(doc: Document): Promise<{ menu: IonicMenu; open: boolean } | undefined> {
  for (const menu of Array.from(doc.querySelectorAll<IonicMenu>('ion-menu'))) {
    const open = typeof menu.isOpen === 'function' && (await menu.isOpen());
    if (open || menu.classList.contains(MENU_SHOWN)) return { menu, open };
  }
  return undefined;
}

/**
 * A window that holds what the person typed and has not saved (hub#1015; Cloudscape, Shopify's `leaveConfirmation`,
 * Power Platform): while it holds something, Back on it asks first instead of closing it.
 */
export interface UnsavedChanges {
  /** An element of the window (its fields), or nothing while it is closed: the overlay that contains it is the window. */
  inside: () => Element | null | undefined;
  /** Does it hold changes not saved yet? Read on each press. */
  dirty: () => boolean;
  /** «Discard changes?»: resolves `true` to throw them away and close the window, `false` to keep editing. */
  confirmDiscard: () => Promise<boolean>;
}

const unsavedWindows = new Set<UnsavedChanges>();

/** A window signs up as holding what the person types; it calls what this returns when it goes. */
export function holdUnsavedChanges(window: UnsavedChanges): () => void {
  unsavedWindows.add(window);
  return () => {
    unsavedWindows.delete(window);
  };
}

/** The window shown by `overlay` that holds unsaved changes now, if any (what layer 1 asks before it closes one). */
export function unsavedChangesIn(overlay: Element): UnsavedChanges | undefined {
  for (const window of unsavedWindows) {
    const fields = window.inside();
    if (fields && overlay.contains(fields) && window.dirty()) return window;
  }
  return undefined;
}

/** Ionic's role for a dismissal by who already asked: it skips the overlay's own `canDismiss`. */
const ASKED = 'handler';

/** Asks the window first; it closes only once the person chose to discard, and then without asking again (hub#1023). */
function askThenClose(window: UnsavedChanges, overlay: IonicOverlay): void {
  window
    .confirmDiscard()
    .then((discard) => {
      if (discard) void overlay.dismiss(undefined, ASKED);
    })
    .catch((error: unknown) => console.error('base: could not ask whether to discard the changes', error));
}

/** Closes the topmost Ionic overlay, if any (layer 1); `counts` leaves out the ones that do not take a Back. */
export function closeTopOverlay(doc: Document = document, counts: (overlay: Element) => boolean = () => true): BackOutcome {
  const overlay = topmostPresentedOverlay(doc, counts);
  if (!overlay) return 'none';
  if (!overlay.backdropDismiss) return 'held';
  const unsaved = unsavedChangesIn(overlay);
  if (unsaved) {
    askThenClose(unsaved, overlay);
    return 'held';
  }
  // Not awaited on purpose (as Ionic does): a `canDismiss` that asks for confirmation must not block the Back of the
  // alert it opens.
  void overlay.dismiss(undefined, 'backdrop');
  return 'closed';
}

/** Closes the topmost thing open on the screen, if any (layers 1–3). */
export async function closeTopmostLayer(doc: Document = document, win: Window = window): Promise<BackOutcome> {
  const overlay = closeTopOverlay(doc);
  if (overlay !== 'none') return overlay;
  const shown = await shownMenu(doc);
  if (shown) {
    if (!shown.open || !shown.menu.close) return 'held';
    void shown.menu.close();
    return 'closed';
  }
  return askSystemBack({ win }) ? 'closed' : 'none';
}

/** The Back of the screen on view; `null` on Home and on a screen with its own frame. */
export function screenBack(doc: Document = document): HTMLElement | null {
  return doc.querySelector<HTMLElement>(SCREEN_BACK);
}

/** One screen still giving way to another. */
const screenChanging = (doc: Document = document): boolean => doc.querySelectorAll(SCREENS_ON_VIEW).length > 1;

export interface SystemBackOptions {
  /** Is the screen on view Home? */
  atHome: () => boolean;
  /** Goes Home, as the menu's «Home» does. */
  goHome: () => unknown;
  /** Where the installed app's bridge lives and `pagehide` is heard. Default `window`. */
  win?: Window;
  /** Layers 1–3. Default `closeTopmostLayer` on `document` and `window`. */
  closeTop?: () => Promise<BackOutcome>;
  /** Layer 4. Default `screenBack` on `document`. */
  screenBack?: () => HTMLElement | null;
}

/**
 * Takes the Android Back button (the `app` plugin's `back-button`, what Tauri's `onBackButtonPress` listens to). With
 * a listener registered Tauri no longer moves the WebView itself, so the shell does what the press means (see above).
 *
 * Resolves how to let go of the button, or `null` where there is none — a browser, or an app that refuses the listener.
 * The listener is also dropped on `pagehide`: Tauri keeps listeners across page loads, and a dead one would swallow the
 * button on whatever page the app loads next.
 */
export async function installSystemBackButton(opts: SystemBackOptions): Promise<(() => void) | null> {
  const win = opts.win ?? window;
  const closeTop = opts.closeTop ?? (() => closeTopmostLayer());
  const findBack = opts.screenBack ?? (() => screenBack());
  const bridge = nativeBridge(win);
  if (!bridge?.addPluginListener) return null;
  let listener: { unregister: () => Promise<void> };
  let listening = true;
  const release = () => {
    if (!listening) return;
    listening = false;
    win.removeEventListener('pagehide', release);
    listener.unregister().catch((error: unknown) => console.error('base: could not let go of the Back button', error));
  };
  try {
    listener = await bridge.addPluginListener(...BACK_BUTTON, async () => {
      if ((await closeTop()) !== 'none') return;
      if (opts.atHome()) {
        // An app build older than `leave_app` refuses it: give the button back to Tauri, whose own Back leaves from the
        // root, instead of a button that no longer does anything.
        await bridge.invoke(LEAVE_APP).catch(release);
        return;
      }
      if (screenChanging()) return;
      const back = findBack();
      if (back) return back.click();
      opts.goHome();
    });
  } catch (error) {
    // The button stays Tauri's (its own Back), as before the shell took it.
    console.warn('base: the app did not hand over its Back button', error);
    return null;
  }
  win.addEventListener('pagehide', release);
  return release;
}
