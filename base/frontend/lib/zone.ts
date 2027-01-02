// The business's clock on a screen (hub#687): its time zone, as `base.business.get` says it — the hub's, the one every
// hour of the server is told in. Followed live, one subscription for the whole tab however many pieces ask (the SDK
// shares it), and unknown until the business answers: `Intl` then uses the device's, never a zone written by hand.
import { type LiveClient, useLive } from '@erplora/ui/sdk';
import { computed, type ComputedRef, onScopeDispose, type ShallowRef, shallowRef } from 'vue';

import type { BusinessOut } from '../../../frontend/generated/operation-types/base';
import { readFailed } from './live-read';

export function useBusinessZone(): ComputedRef<string | undefined> {
  return useBusinessClock().zone;
}

/** The business the tab already follows, asked once outside a component; `undefined` until it answers. */
export function businessNow({ stream }: Pick<LiveClient, 'stream'>): BusinessOut | undefined {
  let business: BusinessOut | undefined;
  // The stream hands a new listener its last answer before `subscribe` returns.
  const leave = stream.subscribe('base.business.get', {}, (event) => {
    if (event.type === 'result') business = event.data as BusinessOut;
  });
  leave();
  return business;
}

/** Its zone. */
export const businessZoneNow = (client: Pick<LiveClient, 'stream'>): string | undefined => businessNow(client)?.timezone;

/** The day it is now in `zone` (`2026-11-24`), or the one the moment `now` fell on: the device's while the zone is not known, or when the browser knows none
 *  by that name. */
export function todayIn(zone: string | undefined, now: Date = new Date()): string {
  const parts = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;
  try {
    return new Intl.DateTimeFormat('en-CA', { ...parts, timeZone: zone }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en-CA', parts).format(now);
  }
}

const WALL_CLOCK = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
/** Built once per zone: every row of a table asks for one. */
const wallClocks = new Map<string | undefined, Intl.DateTimeFormat>();

function wallClock(zone: string | undefined): Intl.DateTimeFormat {
  let found = wallClocks.get(zone);
  if (!found) {
    try {
      found = new Intl.DateTimeFormat('en-CA', { ...WALL_CLOCK, timeZone: zone });
    } catch {
      found = new Intl.DateTimeFormat('en-CA', WALL_CLOCK);
    }
    wallClocks.set(zone, found);
  }
  return found;
}

/** The day and time the clock of `zone` shows at `at` (`2026-11-24T18:05`, as a `datetime-local` field takes it): data
 *  to compare or to paint with `formatTimeOfDay`, never a text for a person. The device's clock while the zone is not
 *  known, or when the browser knows none by that name. */
export function wallClockIn(zone: string | undefined, at: Date | number = new Date()): string {
  const parts = Object.fromEntries(wallClock(zone).formatToParts(at).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** The time, and today and now on the clock of `zone` (`2026-11-24`, `2026-11-24T18:05`), a minute later each minute
 *  while what asked for them lives. */
export function useWallNow(zone: () => string | undefined): {
  clock: Readonly<ShallowRef<Date>>;
  today: ComputedRef<string>;
  now: ComputedRef<string>;
} {
  const clock = shallowRef(new Date());
  const ticker = setInterval(() => (clock.value = new Date()), 60_000);
  onScopeDispose(() => clearInterval(ticker));
  return { clock, today: computed(() => todayIn(zone(), clock.value)), now: computed(() => wallClockIn(zone(), clock.value)) };
}

/** Today on the business's clock (`2026-11-24`), the day a screen counts «today» from: the device's until the business
 *  answers its zone, and the next one at the business's midnight while the screen stays open. */
export function useBusinessToday(): ComputedRef<string> {
  const zone = useBusinessZone();
  return useWallNow(() => zone.value).today;
}

/** The same zone, and whether it could not be read: the screen that cannot go on without it has to say so. */
export function useBusinessClock(): { zone: ComputedRef<string | undefined>; unread: ComputedRef<boolean> } {
  const { data, status, error } = useLive('base.business.get', {});
  return {
    zone: computed(() => data.value?.timezone),
    unread: computed(() => !data.value && (readFailed(status.value, error.value, data.value !== undefined) || status.value === 'reconnecting')),
  };
}
