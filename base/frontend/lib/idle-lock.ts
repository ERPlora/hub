// The till that signs out on its own once nobody touches it, whichever tab of the browser they were using.

/** What counts as somebody using the till: a finger, a key, the wheel. */
export const IDLE_ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

/** Where the tabs of this browser leave the moment of their last activity: a tab nobody touches counts from the
 *  latest of all of them, so it never closes the session that another tab is using. */
const LAST_ACTIVITY_KEY = 'erplora.base.lastActivity';

export interface IdleLockOptions {
  target?: EventTarget;
  /** The storage the tabs of this browser share; its `localStorage` unless told. */
  shared?: Storage;
}

/** Calls `onIdle` once, after `minutes` without activity on `target` nor in the other tabs that share `shared`
 *  (arming it counts as activity: a tab just opened); the returned function disarms it. */
export function createIdleLock(minutes: number, onIdle: () => void, { target = window, shared }: IdleLockOptions = {}): () => void {
  const span = minutes * 60_000;
  let last = 0;
  let done = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = (): void => {
    if (done) return;
    const left = span - (Date.now() - Math.max(last, lastActivityIn(shared)));
    if (left > 0) {
      timer = setTimeout(check, left);
      return;
    }
    stop();
    onIdle();
  };
  const activity = (): void => {
    last = Date.now();
    leaveActivity(shared, last);
  };
  function stop(): void {
    done = true;
    if (timer !== undefined) clearTimeout(timer);
    for (const type of IDLE_ACTIVITY_EVENTS) target.removeEventListener(type, activity, true);
  }
  for (const type of IDLE_ACTIVITY_EVENTS) target.addEventListener(type, activity, { capture: true, passive: true });
  activity();
  timer = setTimeout(check, span);
  return stop;
}

// A browser that blocks its storage (site data turned off) throws on reaching it: each tab then counts on its own.
function lastActivityIn(shared: Storage | undefined): number {
  try {
    return Number((shared ?? localStorage).getItem(LAST_ACTIVITY_KEY));
  } catch {
    return 0;
  }
}

function leaveActivity(shared: Storage | undefined, at: number): void {
  try {
    (shared ?? localStorage).setItem(LAST_ACTIVITY_KEY, String(at));
  } catch {
    // Nothing kept: this tab counts its own minutes.
  }
}

/** The idle lock of `minutes` (none while null), armed again only when `set` brings other minutes: the same ones
 *  answered again (the live stream reconnecting) keep counting from the last touch. Once stopped, it stays so. */
export function followIdleLock(minutes: number | null, onIdle: () => void, options: IdleLockOptions) {
  let current = minutes;
  let stopped = false;
  const arm = (value: number | null) => (value ? createIdleLock(value, onIdle, options) : () => undefined);
  let disarm = arm(current);
  return {
    set(next: number | null): void {
      if (stopped || next === current) return;
      current = next;
      disarm();
      disarm = arm(next);
    },
    stop(): void {
      stopped = true;
      disarm();
    },
  };
}
