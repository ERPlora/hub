// When a draft is saved: a while after the person stops typing, one save at a time (a change made during a save is
// saved after it), and at once when the page asks before leaving or sending.
import { onScopeDispose } from 'vue';

/** How long after the last change a draft is saved. */
export const SAVE_DELAY = 2000;

export interface DraftSaver {
  /** A change: the draft is saved `delay` after the last one. */
  schedule: () => void;
  /** Saves now (after the save on its way); whether everything written is kept. */
  flush: () => Promise<boolean>;
  /** Waits for the save on its way, if any, and forgets the one waiting: nothing more is saved. */
  settle: () => Promise<void>;
}

export function useDraftSaver(save: () => Promise<boolean>, delay = SAVE_DELAY): DraftSaver {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<boolean> | null = null;
  let again = false;

  function schedule(): void {
    clearTimeout(timer);
    timer = setTimeout(() => void run(), delay);
  }

  async function run(): Promise<boolean> {
    clearTimeout(timer);
    timer = undefined;
    if (running) {
      again = true;
      return running;
    }
    running = save();
    try {
      return await running;
    } finally {
      running = null;
      if (again) {
        again = false;
        schedule();
      }
    }
  }

  async function flush(): Promise<boolean> {
    if (running) await running.catch(() => false);
    return run();
  }

  async function settle(): Promise<void> {
    clearTimeout(timer);
    again = false;
    if (running) await running.catch(() => false);
  }

  onScopeDispose(() => clearTimeout(timer));
  return { schedule, flush, settle };
}
