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
//
// All of it for every page, a customer's without a session too (`main.ts`), and for the first page of a visit, which gets
// a step of its own in the history while something is open (`back-step.ts`, hub#4096).
import { askSystemBack, BACK_LAYER_EVENT } from '@erplora/ui/shell';
import type { Router, RouterHistory } from 'vue-router';

import { createBackStep } from './back-step';
import { type BackOutcome, closeShownMenu, closeTopOverlay, IONIC_OVERLAYS } from './system-back';

/** Ionic's events on every overlay as it starts closing, and as it opens again (an inline one is reused). */
const LEAVING = 'willDismiss';
const OPENING = 'willPresent';
/** Ionic's event on the side menu as it starts to slide in. */
const MENU_OPENING = 'ionWillOpen';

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

/** Calls `opened` each time something the browser's Back closes opens: an Ionic window, the side menu, a screen's layer. */
function watchOpenings(doc: Document, opened: () => void): () => void {
  const onOverlay = (event: Event) => {
    if ((event.target as Element).matches(IONIC_OVERLAYS)) opened();
  };
  doc.addEventListener(OPENING, onOverlay);
  doc.addEventListener(MENU_OPENING, opened);
  window.addEventListener(BACK_LAYER_EVENT, opened);
  return () => {
    doc.removeEventListener(OPENING, onOverlay);
    doc.removeEventListener(MENU_OPENING, opened);
    window.removeEventListener(BACK_LAYER_EVENT, opened);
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
  /** Goes on back, out of the first page of the visit. Default the browser's own `history.back()`. */
  leave?: () => void;
}

/** Takes the browser's Back while a window or a layer of the screen is open. Gives back what lets go of it. */
export function installBrowserBack(router: Router, opts: BrowserBackOptions = {}): () => void {
  const doc = opts.doc ?? document;
  const leave = opts.leave ?? (() => window.history.back());
  const { history } = router.options;
  const watch = watchLeavingOverlays(doc);
  const closeTop = opts.closeTop ?? (() => closeTopOverlay(doc, (overlay) => !watch.leaving(overlay)));
  const step = createBackStep(history);
  const stopWatchingOpenings = watchOpenings(doc, step.add);

  const ownSteps = watchOwnSteps(history);
  const closeOwn = (byPage: boolean) => !byPage && (closeShownMenu(doc) !== 'none' || askSystemBack({ from: 'browser' }));

  // The history says it was a Back before the router's guards run: it calls its listeners on the step itself.
  let wentBack = false;
  let byPage = false;
  let stepUndone = false;
  const stopListening = history.listen((_to, _from, info) => {
    wentBack = info.delta < 0;
    byPage = ownSteps.take();
    stepUndone = step.undone(info);
  });
  const stopGuarding = router.beforeEach((to, from) => {
    const back = wentBack;
    wentBack = false;
    if (back && (closeTop() !== 'none' || closeOwn(byPage))) return false;
    // The address changed on the step (a window it opened closed, a list was searched): the entry under it takes it too,
    // or going out would bring the old one back, and its window with it.
    const stale = stepUndone && to.fullPath !== from.fullPath;
    return stale ? { path: from.path, query: from.query, hash: from.hash, replace: true } : true;
  });
  // A Back another guard turned down first (a screen asked to keep its unsaved changes) never reaches the guard above:
  // forgotten here, or the next way forward would be taken for it.
  const stopForgetting = router.afterEach((_to, _from, failure) => {
    const goesOn = stepUndone && !failure;
    wentBack = false;
    stepUndone = false;
    // One turned down is put back where it was.
    if (!failure) step.settled();
    if (goesOn) leave();
  });

  return () => {
    stopForgetting();
    stopGuarding();
    stopListening();
    stopWatchingOpenings();
    ownSteps.stop();
    watch.stop();
  };
}
