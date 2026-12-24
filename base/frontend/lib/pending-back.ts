// A step of the history the router is still deciding on, because the screen being left asks «Discard changes?» first.
// The browser has moved already: its address is the next page's, and there one more Back may leave the Hub. While the
// question waits the browser goes back to the screen's entry (`hold`); the step is taken again only once the screen
// lets go (`release`).
import type { RouterHistory } from 'vue-router';

import type { QuietSteps } from './quiet-steps';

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

/** `current` is the address of the screen on view. */
export function createPendingBack(history: RouterHistory, current: () => string, steps: QuietSteps): PendingBack {
  let step: { to: string; delta: number; back?: Promise<void> } | null = null;

  return {
    told: ({ delta }) => {
      step = { to: history.location, delta };
    },
    waiting: () => step !== null && (step.back !== undefined || history.location !== current()),
    hold() {
      if (step) step.back ??= steps.take(-step.delta);
    },
    held: () => step?.back !== undefined,
    async release() {
      const released = step;
      if (!released?.back) return;
      await released.back;
      released.back = undefined;
      await steps.take(released.delta);
    },
    ended(address) {
      if (step?.to === address) step = null;
    },
  };
}
