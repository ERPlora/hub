// A step of the history the router is still deciding on, because the screen being left asks «Discard changes?» first.
// The browser has moved already: its address is the next page's, and there one more Back may leave the Hub. While the
// question waits the browser goes back to the screen's entry (`hold`); the step is taken again only once the screen
// lets go (`release`).
import type { RouterHistory } from 'vue-router';

export interface PendingBack {
  /** The router was told of this step. */
  told: (move: { delta: number }) => void;
  /** Is the router still deciding on a step? */
  waiting: () => boolean;
  /** Puts the browser back on the screen's entry until the router decides. */
  hold: () => void;
  held: () => boolean;
  /** The router goes on: the browser takes the step again, before the router reads its entry. */
  release: () => Promise<void>;
  /** The router settled on, or turned down, the way to `address`. */
  ended: (address: string) => void;
}

/** `current` is the address of the screen on view; `go` moves the history. */
export function createPendingBack(history: RouterHistory, current: () => string, go: RouterHistory['go']): PendingBack {
  let step: { to: string; delta: number; back?: Promise<void> } | null = null;

  /** A step nobody hears of; the browser takes it a moment later, the history in memory at once. */
  function moved(delta: number): Promise<void> {
    const from = history.location;
    return new Promise((resolve) => {
      const done = () => {
        window.removeEventListener('popstate', done);
        resolve();
      };
      window.addEventListener('popstate', done);
      go(delta, false);
      if (history.location !== from) done();
    });
  }

  return {
    told: ({ delta }) => {
      step = { to: history.location, delta };
    },
    waiting: () => step !== null && (step.back !== undefined || history.location !== current()),
    hold() {
      if (step) step.back ??= moved(-step.delta);
    },
    held: () => step?.back !== undefined,
    async release() {
      const released = step;
      if (!released?.back) return;
      await released.back;
      released.back = undefined;
      await moved(released.delta);
    },
    ended(address) {
      if (step?.to === address) step = null;
    },
  };
}
