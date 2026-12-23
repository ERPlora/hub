// What the display remembers between updates (KITCHEN-F10, F16): the tickets it already showed — so it
// rings for a new one or one just rushed, never for what was on the board when it opened — and the
// station this device works at (Toast, Square and Fresh pin a screen to its station).
import type { BoardOut } from '../operations/board';
import type { Priority } from '../operations/fields';
import type { ItemOut } from '../operations/tickets';

/** Where the station of this device is kept (`''`: every station; `none`; or a station's id). */
export const STATION_KEY = 'kitchen.display.station';

/** What the display knew of the board: the tickets it showed, cooking or on the pass, and how many there were. */
export interface KnownBoard {
  priorities: Map<string, Priority>;
  inFlight: number;
  truncated: boolean;
}

export interface Arrivals {
  /** Ring now: a ticket arrived, or one turned rush. */
  ring: boolean;
  known: KnownBoard;
}

/** Compares the tickets being cooked with what the display already knew (`undefined`: the first result). The
 *  ones waiting on the pass count as known: one the pass recalls to the line is not a new ticket. With more
 *  tickets than the board shows, one never seen may have only been waiting its turn, and a new one may not show yet:
 *  there, a ticket arrived when there are more of them. */
export function arrivals(known: KnownBoard | undefined, board: BoardOut): Arrivals {
  const now: KnownBoard = {
    priorities: new Map([...board.ready, ...board.cooking].map((ticket) => [ticket.id, ticket.priority] as const)),
    inFlight: board.cooking_count + board.ready_count,
    truncated: board.truncated,
  };
  if (known === undefined) return { ring: false, known: now };
  const partial = known.truncated || now.truncated;
  const rushed = board.cooking.some((ticket) => ticket.priority === 'rush' && known.priorities.get(ticket.id) !== 'rush');
  const arrived = partial ? now.inFlight > known.inFlight : board.cooking.some((ticket) => !known.priorities.has(ticket.id));
  return { ring: rushed || arrived, known: now };
}

export function rememberedStation(): string {
  try {
    return globalThis.localStorage?.getItem(STATION_KEY) ?? '';
  } catch {
    return '';
  }
}

export function rememberStation(station: string): void {
  try {
    if (station) globalThis.localStorage?.setItem(STATION_KEY, station);
    else globalThis.localStorage?.removeItem(STATION_KEY);
  } catch {
    // A browser that keeps nothing (private mode): the station is chosen every time, as before.
  }
}

/** A menu of a ticket (KITCHEN-F06): its line of the check and its header. */
export interface MenuHead {
  lineId: string;
  name: string;
}

/** A run of dishes on a card: the dishes of one menu under its header, or one dish ordered on its own. */
export interface DishGroup {
  menu: MenuHead | null;
  items: ItemOut[];
}

/** The dishes of a ticket as the card paints them: the consecutive dishes of a menu's line
 * under that menu, each other dish on its own. */
export function groupMenus(items: readonly ItemOut[]): DishGroup[] {
  const groups: DishGroup[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (item.menu_line_id && last?.menu?.lineId === item.menu_line_id) last.items.push(item);
    else if (item.menu_line_id) groups.push({ menu: { lineId: item.menu_line_id, name: item.menu_name }, items: [item] });
    else groups.push({ menu: null, items: [item] });
  }
  return groups;
}
