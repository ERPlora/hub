// An entry the Hub holds back because it would sign another device of the business out, its plan covering no more
// devices at a time (BASE-F57): `/auth/entry` says which devices, enters anyway or leaves it. The Access page asks
// before entering, as Adobe, Steam or Deezer do before they take another device's place.
import { ApiError } from '@erplora/ui/sdk';
import { ref } from 'vue';

import { leaveTo, safeNext } from './access';
import { doorRequest } from './door-request';

/** The PIN pad's answer to an entry held back (`/auth/pin`, `/auth/badge`). */
export const ENTRY_HELD = 'base.entry_held';
const ENTRY_NOT_HELD = 'base.entry_not_held';
const ENTRY_PATH = '/auth/entry';

/** A device the entry would sign out: its name in «Devices», its browser, who entered on it last and what it does for
 *  the apps («Prints on Bar»). */
export interface HeldDevice {
  name: string;
  agent: string;
  last_user: string;
  duties: string[];
}

/** What `/auth/entry` says of the held entry: whether there is one still, how many devices the plan covers, which it
 *  would sign out (the one entered on longest ago first) and where to cover more. */
export interface HeldEntry {
  held: boolean;
  covered: number | null;
  devices: HeldDevice[];
  plan_url: string;
}

/** Whether `reason` says the Hub holds no entry here any more (five minutes passed, or it was used). */
const notHeld = (reason: unknown): reason is ApiError => reason instanceof ApiError && reason.code === ENTRY_NOT_HELD;

/** The held entry of the Access page: `show` reads it (and goes straight in when nobody would be signed out any more),
 *  `enter` enters anyway with a full load, `leave` signs nobody out. An entry no longer held (its five minutes passed)
 *  closes, with `gone` for the Access page to say so. */
export function useHeldEntry() {
  const open = ref(false);
  const entry = ref<HeldEntry | null>(null);
  const pending = ref(false);
  const error = ref<unknown>(null);
  const gone = ref(false);

  function failed(reason: unknown): void {
    pending.value = false;
    if (notHeld(reason)) [open.value, gone.value] = [false, true];
    else error.value = reason;
  }

  async function enter(): Promise<void> {
    [pending.value, error.value] = [true, null];
    try {
      leaveTo(safeNext((await doorRequest({ method: 'POST', path: ENTRY_PATH })).next));
    } catch (reason) {
      failed(reason);
    }
  }

  async function show(): Promise<void> {
    [open.value, entry.value, pending.value, error.value, gone.value] = [true, null, true, null, false];
    try {
      const answer = (await doorRequest({ method: 'GET', path: ENTRY_PATH })) as unknown as HeldEntry;
      if (!answer.held) [open.value, gone.value] = [false, true];
      else if (!answer.devices?.length) return await enter();
      [entry.value, pending.value] = [answer.held ? answer : null, false];
    } catch (reason) {
      failed(reason);
    }
  }

  async function leave(): Promise<void> {
    [open.value, entry.value, error.value] = [false, null, null];
    try {
      await doorRequest({ method: 'DELETE', path: ENTRY_PATH });
    } catch (reason) {
      // Left anyway: the Hub forgets it in five minutes and, meanwhile, signs nobody out.
      console.warn('base: the held entry could not be left', reason);
    }
  }

  return { open, entry, pending, error, gone, show, enter, leave };
}
