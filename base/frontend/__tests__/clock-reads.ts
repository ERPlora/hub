// Test helper of the pieces that run a live query again by the clock while the page is in sight (the bell's counters,
// Printing's summary): the fake timers of one test only, and the runs again of an operation the page asks of the open
// stream, each answered as the server would, with a result on that stream.
import { vi } from 'vitest';

import { flush, type LiveChange } from '../../../packages/ui/src/sdk/__tests__/live-harness';

/** Runs `test` with fake timers that still let real time pass, and gives the real ones back after it. */
export function withFakeTimers(test: () => Promise<void>): () => Promise<void> {
  return async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'] });
    try {
      await test();
    } finally {
      vi.useRealTimers();
    }
  };
}

/** `reads` counts the times the page asked the open stream to run `op` again (a change that adds it once more), and
 *  `tick` moves the fake clock on, answers each new one with `respond` (given its number, from 1) and lets the page
 *  settle. */
export function clockReads(net: { readonly changes: readonly LiveChange[] }, op: string, respond: (run: number) => Promise<void>) {
  let answered = 0;
  const reads = () => net.changes.filter((change) => change.add.some((sub) => sub.op === op)).length;
  const tick = async (ms: number) => {
    vi.advanceTimersByTime(ms);
    await flush();
    while (answered < reads()) await respond(++answered);
  };
  return { reads, tick };
}
