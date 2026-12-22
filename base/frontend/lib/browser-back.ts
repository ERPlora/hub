// The browser's own Back (Chrome's on an Android tablet, the arrow on a computer) with a window open on top (BASE-F05,
// hub#3912): the screen stays and the window closes, as the installed app's Back does (`closeTopOverlay`); one holding
// what the person typed asks «Discard changes?» first. The Back is a history step the router has already taken, so it
// is turned down in a route guard, which puts the address back; @ionic/vue-router, patched in @erplora/ui, drops the
// direction it had staged for it.
//
// A window that closes by its own way and then takes its own step back in the history (a record over its list, the file
// picker) is already leaving when that step comes: that Back is the window's, and it goes through.
//
// With no window open, the same Back closes the layer the screen itself has open on top (the till's check drawer on a
// phone, «Open checks»), asked through `erplora:back` (hub#3990). A step back the page takes, like the topbar's arrow, is
// not the browser's button: it leaves the screen whatever layer is open.
import { askSystemBack } from '@erplora/ui/shell';
import type { Router, RouterHistory } from 'vue-router';

import { type BackOutcome, closeTopOverlay } from './system-back';

/** Ionic's events on every overlay as it starts closing, and as it opens again (an inline one is reused). */
const LEAVING = 'willDismiss';
const OPENING = 'willPresent';

/** The overlays that have started closing, as Ionic says it. */
function watchLeavingOverlays(doc: Document): { leaving: (overlay: Element) => boolean; stop: () => void } {
  const closing = new WeakSet<EventTarget>();
  const onLeaving = (event: Event) => {
    if (event.target) closing.add(event.target);
  };
  const onOpening = (event: Event) => {
    if (event.target) closing.delete(event.target);
  };
  doc.addEventListener(LEAVING, onLeaving);
  doc.addEventListener(OPENING, onOpening);
  return {
    leaving: (overlay) => closing.has(overlay),
    stop: () => {
      doc.removeEventListener(LEAVING, onLeaving);
      doc.removeEventListener(OPENING, onOpening);
    },
  };
}

/** Tells the steps the page asks the history for from the ones the browser's buttons take: only the page calls `go`. */
function watchOwnSteps(history: RouterHistory): { take: () => boolean; stop: () => void } {
  const { go } = history;
  let asked = false;
  history.go = (delta, triggerListeners) => {
    // A silent step puts back a refused one: no listener hears it.
    if (triggerListeners !== false) asked = true;
    go.call(history, delta, triggerListeners);
  };
  return {
    take: () => {
      const own = asked;
      asked = false;
      return own;
    },
    stop: () => {
      history.go = go;
    },
  };
}

export interface BrowserBackOptions {
  /** Where the windows are. Default `document`. */
  doc?: Document;
  /** Closes the window on top. Default `closeTopOverlay` on `doc`, leaving out the windows already closing. */
  closeTop?: () => BackOutcome;
}

/** Takes the browser's Back while a window or a layer of the screen is open. Gives back what lets go of it. */
export function installBrowserBack(router: Router, opts: BrowserBackOptions = {}): () => void {
  const doc = opts.doc ?? document;
  const watch = watchLeavingOverlays(doc);
  const closeTop = opts.closeTop ?? (() => closeTopOverlay(doc, (overlay) => !watch.leaving(overlay)));

  const ownSteps = watchOwnSteps(router.options.history);
  const closeLayer = (byPage: boolean) => !byPage && askSystemBack({ from: 'browser' });

  // The history says it was a Back before the router's guards run: it calls its listeners on the step itself.
  let wentBack = false;
  let byPage = false;
  const stopListening = router.options.history.listen((_to, _from, info) => {
    wentBack = info.delta < 0;
    byPage = ownSteps.take();
  });
  const stopGuarding = router.beforeEach(() => {
    const back = wentBack;
    wentBack = false;
    return !back || (closeTop() === 'none' && !closeLayer(byPage));
  });
  // A Back another guard turned down first (a screen asked to keep its unsaved changes) never reaches the guard above:
  // forgotten here, or the next way forward would be taken for it.
  const stopForgetting = router.afterEach(() => {
    wentBack = false;
  });

  return () => {
    stopForgetting();
    stopGuarding();
    stopListening();
    ownSteps.stop();
    watch.stop();
  };
}
