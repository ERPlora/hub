// The browser's own Back (Chrome's on an Android tablet, the arrow on a computer) with a window open on top (BASE-F05,
// hub#3912): the screen stays and the window closes, as the installed app's Back does (`closeTopOverlay`); one holding
// what the person typed asks «Discard changes?» first. The Back is a history step the router has already taken, so it
// is turned down in a route guard, which puts the address back; @ionic/vue-router, patched in @erplora/ui, drops the
// direction it had staged for it.
//
// A window that closes by its own way and then takes its own step back in the history (a record over its list, the file
// picker) is already leaving when that step comes: that Back is the window's, and it goes through.
import type { Router } from 'vue-router';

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

export interface BrowserBackOptions {
  /** Where the windows are. Default `document`. */
  doc?: Document;
  /** Closes the window on top. Default `closeTopOverlay` on `doc`, leaving out the windows already closing. */
  closeTop?: () => BackOutcome;
}

/** Takes the browser's Back while a window is open. Gives back what lets go of it. */
export function installBrowserBack(router: Router, opts: BrowserBackOptions = {}): () => void {
  const doc = opts.doc ?? document;
  const watch = watchLeavingOverlays(doc);
  const closeTop = opts.closeTop ?? (() => closeTopOverlay(doc, (overlay) => !watch.leaving(overlay)));

  // The history says it was a Back before the router's guards run: it calls its listeners on the step itself.
  let wentBack = false;
  const stopListening = router.options.history.listen((_to, _from, info) => {
    wentBack = info.delta < 0;
  });
  const stopGuarding = router.beforeEach(() => {
    const back = wentBack;
    wentBack = false;
    return !back || closeTop() === 'none';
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
    watch.stop();
  };
}
