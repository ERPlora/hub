// The browser's own Back (Chrome's on an Android tablet, the arrow on a computer) with a window open on top (BASE-F05,
// hub#3912): the screen stays and the window closes, as the installed app's Back does (`closeTopOverlay`); one holding
// what the person typed asks «Discard changes?» first. The Back is a history step the browser has already taken, so it
// is put back, and neither the router nor Ionic hears of it (`history-gate.ts`).
//
// With no window open, the same Back closes the layer the screen itself has open on top (the till's check drawer on a
// phone, «Open checks»), asked through `erplora:back` (hub#3990).
//
// With nothing open, a screen with unsaved changes asks in its own route guard, and the browser waits for the answer on
// the screen's entry (`pending-back.ts`).
//
// A step back the page itself asks for is not the browser's button, and it goes through closing nothing: the topbar's
// arrow, or a window that closes by its own way and takes its own step back in the history (a record over its list, the
// file picker's sheet over a product's window, which must stay open).
//
// All of it for every page, a customer's without a session too (`main.ts`), and for the first page of a visit, which gets
// a step of its own in the history while something is open (`back-step.ts`, hub#4096).
import { askSystemBack, BACK_LAYER_EVENT } from '@erplora/ui/shell';
import type { Router, RouterHistory } from 'vue-router';

import { createBackStep } from './back-step';
import { gateOf } from './history-gate';
import { createPendingBack } from './pending-back';
import { createQuietSteps } from './quiet-steps';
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

/** Tells the steps the page asks the history for from the ones the browser's buttons take: only the page calls `go`.
 *  One waits for the step on its way (`landed`). A silent one is the router putting back a step it turned down, which
 *  `alreadyBack` says is put back already. */
function watchOwnSteps(
  history: RouterHistory,
  landed: () => Promise<void> | null,
  alreadyBack: () => boolean,
): { take: () => boolean; stop: () => void } {
  const { go } = history;
  let asked = false;
  const ask = (delta: number) => {
    asked = true;
    go.call(history, delta);
  };
  history.go = (delta, triggerListeners) => {
    if (triggerListeners === false) {
      if (!alreadyBack()) go.call(history, delta, false);
      return;
    }
    const onItsWay = landed();
    if (onItsWay) void onItsWay.then(() => ask(delta));
    else ask(delta);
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
  const quiet = createQuietSteps(history, history.go.bind(history));
  const pending = createPendingBack(history, () => router.currentRoute.value.fullPath, quiet);
  // What opens while the router decides on a step is a question about it, and the history is on the page under it: the
  // page's own step has no place there.
  const stopWatchingOpenings = watchOpenings(doc, () => (pending.waiting() ? pending.hold() : step.add()));

  const ownSteps = watchOwnSteps(history, quiet.landed, pending.held);
  const closesSomething = () => closeTop() !== 'none' || closeShownMenu(doc) !== 'none' || askSystemBack({ from: 'browser' });

  let stepUndone = false;
  const gate = gateOf(history);
  gate.lets = (info) => {
    const byPerson = !ownSteps.take() && info.delta < 0;
    // One question at a time: a Back while it waits closes it, or finds it closing.
    if (byPerson && (closesSomething() || pending.held())) {
      void quiet.take(-info.delta);
      return false;
    }
    stepUndone = step.undone(info);
    pending.told(info);
    return true;
  };
  const stopGuarding = router.beforeEach((to, from) => {
    // The address changed on the step (a window it opened closed, a list was searched): the entry under it takes it too,
    // or going out would bring the old one back, and its window with it.
    const stale = stepUndone && to.fullPath !== from.fullPath;
    return stale ? { path: from.path, query: from.query, hash: from.hash, replace: true } : true;
  });
  const stopReleasing = router.beforeResolve(() => pending.release());
  const stopForgetting = router.afterEach((to, _from, failure) => {
    const goesOn = stepUndone && !failure;
    stepUndone = false;
    pending.ended(to.fullPath);
    // One turned down is put back where it was.
    if (!failure) step.settled();
    if (goesOn) leave();
  });

  return () => {
    stopForgetting();
    stopReleasing();
    stopGuarding();
    gate.lets = () => true;
    stopWatchingOpenings();
    ownSteps.stop();
    watch.stop();
  };
}
