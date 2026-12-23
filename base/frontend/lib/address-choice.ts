// A choice a list makes beside its table's filters (its status, its period, its day) kept in the address under its own
// parameter, as the table keeps the rest: a reload, Back or a link shows the list as it was left. Without one in the
// address it is the screen's starting value, which leaves the address clean. A pick replaces the entry before the list
// asks again, so the table writes its page over an address that already says it; what else the pick changes (the date
// range a period replaces) goes in that same step, never in a second write that would race the first.
import { computed, inject, type WritableComputedRef } from 'vue';
import { type LocationQuery, routeLocationKey, routerKey } from 'vue-router';

import { isoDay } from './home-dates';

/** What else a pick writes: a value per parameter, `null` to take it away. */
export type Alongside = (next: string) => Readonly<Record<string, string | null>>;

export interface AddressValueOptions {
  /** Whether what the address says is a value the screen offers. */
  valid: (said: string) => boolean;
  /** The starting value, while the address says none: it may follow the business (its day, its month). */
  fallback: () => string;
  alongside?: Alongside;
}

/** A value that is not one of a fixed few (a month, a day, a person). Ionic keeps a screen mounted under the next one:
 *  only its own path moves it. Without a router it is its fallback. */
export function useAddressValue(param: string, { valid, fallback, alongside }: AddressValueOptions): WritableComputedRef<string> {
  const router = inject(routerKey, null);
  const route = inject(routeLocationKey, null);
  const ownPath = route?.path;
  const onView = (): boolean => route !== null && route.path === ownPath;
  const fromAddress = (): string => {
    const said = route?.query[param];
    return typeof said === 'string' && valid(said) ? said : fallback();
  };

  let shown = fromAddress();
  return computed({
    get: () => {
      if (onView()) shown = fromAddress();
      return shown;
    },
    set: (next) => {
      const starting = next === fallback();
      if (!router || !route || !onView() || (!starting && !valid(next))) return;
      const query: LocationQuery = { ...route.query, ...alongside?.(next), [param]: starting ? null : next };
      for (const [name, value] of Object.entries(query)) if (value === null) delete query[name];
      // The screen's own `#` stays: a location of only a query would drop it.
      void router.replace({ query, hash: route.hash });
    },
  });
}

/** One of `values`, the first one to begin with. */
export function useAddressChoice<V extends string>(param: string, values: readonly V[], options: { alongside?: Alongside } = {}): WritableComputedRef<V> {
  return useAddressValue(param, { valid: (said) => values.includes(said as V), fallback: () => values[0], ...options }) as WritableComputedRef<V>;
}

/** A day of the calendar (`YYYY-MM-DD`), `today` to begin with: the business's, which may arrive after the screen. */
export function useAddressDay(param: string, today: () => string): WritableComputedRef<string> {
  return useAddressValue(param, { valid: (said) => isoDay(said) !== undefined, fallback: today });
}
