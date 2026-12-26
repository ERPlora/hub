// A step of the page's own in the history, for the browser's Back to undo. On the first page of a visit (a QR, a bookmark,
// a link of another site) nothing of the Hub is behind: that Back leaves without the router hearing of it, whatever is
// open on top. The step, the same address again, goes in as something opens. It stays once that closes: taking it back
// then would race with the screen the person may be on their way to, so the Back that lands under it goes on instead.
import type { RouterHistory } from 'vue-router';

/** What marks the step in its entry's state, which a reload keeps. */
const STEP = 'backStep';

const isStep = (state: RouterHistory['state']): boolean => state[STEP] === true;

/** Ionic finds the screen of an entry by its place in the history (`position`), counted from the first page's. The step
 *  takes the page's place, and the page under it, never on view again, goes one down: else every screen opened after
 *  the step is one place off for Ionic, which then keeps the wrong one on view after a Back. A history in memory counts
 *  no places. */
function lowerThePage(history: RouterHistory): void {
  const { position } = history.state;
  if (typeof position === 'number') window.history.replaceState({ ...window.history.state, position: position - 1 }, '');
}

export interface BackStep {
  /** Something opened: the page has something of its own behind from now on. */
  add: () => void;
  /** Did this move of the history go from the step to the page under it? */
  undone: (move: { delta: number }) => boolean;
  /** The router settled on an entry. */
  settled: () => void;
}

export function createBackStep(history: RouterHistory): BackStep {
  let onStep = isStep(history.state);
  return {
    add() {
      if (onStep || history.state.back !== null) return;
      lowerThePage(history);
      // Still the first page for what asks what is behind (a window that closes, the topbar's arrow).
      history.push(history.location, { back: null, [STEP]: true });
      onStep = true;
    },
    undone: (move) => onStep && move.delta === -1,
    settled() {
      onStep = isStep(history.state);
    },
  };
}
