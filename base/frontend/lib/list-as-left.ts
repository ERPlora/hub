// Where the list a record was opened from is in the history, as it was left: its search, filters, period and page live in
// its address. A screen that goes back to its list in place of a record that no longer exists shows it as the bar's Back
// leaves it, without a second copy of it in the history.
import type { Router } from 'vue-router';

/** The browser's own list of history entries (the Navigation API), where the browser has one. */
interface HistoryEntries {
  entries: () => readonly Pick<NavigationHistoryEntry, 'url' | 'sameDocument'>[];
  readonly currentEntry: Pick<NavigationHistoryEntry, 'index'> | null;
}

/** The list as it was left: its address and, when it was left in this same load of the page, how many entries down. */
export interface ListAsLeft {
  address: string;
  steps?: number;
}

const pathOf = (address: string): string => address.split(/[?#]/, 1)[0];

/** Without the browser's list of entries: the entry right below (vue-router's `history.state.back`), when it is the list. */
function listBelow(list: string, state: unknown): ListAsLeft | undefined {
  const back = (state as { back?: unknown } | null)?.back;
  return typeof back === 'string' && pathOf(back) === list ? { address: back } : undefined;
}

/**
 * The entry of `list` nearest below the record's, with only the list's own records in between (the arrows of a queue open
 * the next one over the last). None when the record was opened from somewhere else. A list left in an earlier load of the
 * page (the record reloaded) gives only its address: stepping back there would load the whole page again. Without the
 * browser's list of entries, only the entry right below, and only its address, since vue-router cannot tell one load of
 * the page from another.
 */
export function listAsLeft(list: string, { history, navigation }: { history: { state: unknown }; navigation?: HistoryEntries }): ListAsLeft | undefined {
  const index = navigation?.currentEntry?.index ?? -1;
  if (!navigation || index < 0) return listBelow(list, history.state);
  const entries = navigation.entries();
  for (let below = index - 1; below >= 0; below -= 1) {
    const { url, sameDocument } = entries[below];
    const at = url ? new URL(url) : undefined;
    if (at?.pathname === list) return { address: `${at.pathname}${at.search}${at.hash}`, ...(sameDocument ? { steps: index - below } : {}) };
    if (!at?.pathname.startsWith(`${list}/`)) return undefined;
  }
  return undefined;
}

/** Steps back onto the list's entry, as the bar's Back does; settles once the router is there. */
function stepBack(router: Router, steps: number): Promise<void> {
  return new Promise((settled) => {
    const stop = router.afterEach(() => {
      stop();
      settled();
    });
    router.go(-steps);
  });
}

/** Back to `list` in place of the record on view: onto its entry as it was left, else to its address. TypeScript's
 *  types of `window` do not have the Navigation API yet. */
export async function goBackToList(router: Router, list: string): Promise<void> {
  const { navigation } = window as Window & { navigation?: HistoryEntries };
  const left = listAsLeft(list, { history: router.options.history, navigation });
  if (left?.steps) await stepBack(router, left.steps);
  else await router.replace(left?.address ?? list);
}
