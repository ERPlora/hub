// Steps of the history that put the browser on the entry the router is already on: nobody hears of them. The browser
// takes one a moment after it is asked for, and a step asked for meanwhile would start from the wrong entry and be
// lost, so the page's own wait (`landed`).
import type { RouterHistory } from 'vue-router';

export interface QuietSteps {
  /** Resolves once the browser is there. */
  take: (delta: number) => Promise<void>;
  /** The step on its way, if any. */
  landed: () => Promise<void> | null;
}

/** `go` moves the history: the browser's lands later, the one in memory at once. */
export function createQuietSteps(history: RouterHistory, go: RouterHistory['go']): QuietSteps {
  let onItsWay: Promise<void> | null = null;

  function take(delta: number): Promise<void> {
    let there = false;
    const step = new Promise<void>((resolve) => {
      const done = () => {
        window.removeEventListener('popstate', done);
        there = true;
        onItsWay = null;
        resolve();
      };
      window.addEventListener('popstate', done);
      const from = history.location;
      go(delta, false);
      if (history.location !== from) done();
    });
    if (!there) onItsWay = step;
    return step;
  }

  return { take, landed: () => onItsWay };
}
