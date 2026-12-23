// What the display remembers between updates (KITCHEN-F10, F16): which tickets it already showed, to
// ring for a new one or one just rushed (never for what was on the board when it opened), and the station
// this device works at.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { board, item, ticket } from '../__tests__/kitchen';
import type { BoardOut } from '../operations/board';
import type { TicketOut } from '../operations/tickets';
import { arrivals, groupMenus, rememberedStation, rememberStation, STATION_KEY } from './board';

/** The browser's localStorage (the test environment has none). */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
}

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));

/** What a first board leaves known. */
const after = (first: BoardOut) => arrivals(undefined, first).known;

describe('arrivals', () => {
  it('learns the board on its first result without ringing', () => {
    const first = arrivals(undefined, board({ cooking: [ticket('a'), ticket('b')] }));
    expect(first.ring).toBe(false);
    expect([...first.known.priorities.keys()]).toEqual(['a', 'b']);
  });

  it('rings once for any new ticket, and for one that turns rush', () => {
    const known = after(board({ cooking: [ticket('a')] }));
    expect(arrivals(known, board({ cooking: [ticket('a'), ticket('b'), ticket('c')] })).ring).toBe(true);
    expect(arrivals(known, board({ cooking: [ticket('a', { priority: 'rush' })] })).ring).toBe(true);
    expect(arrivals(known, board({ cooking: [ticket('a')] })).ring).toBe(false);
  });

  it('rings for a new ticket that comes in as another leaves', () => {
    const known = after(board({ cooking: [ticket('a')] }));
    expect(arrivals(known, board({ cooking: [ticket('b')] })).ring).toBe(true);
  });

  it('never rings for a ticket the pass recalls: it was on the board, under «Ready» (KITCHEN-F12, F16)', () => {
    const known = after(board({ cooking: [ticket('a')], ready: [ticket('b', { status: 'ready' })] }));
    expect(arrivals(known, board({ cooking: [ticket('a'), ticket('b', { status: 'preparing' })] })).ring).toBe(false);
    expect(arrivals(known, board({ cooking: [ticket('a'), ticket('c')], ready: [ticket('b', { status: 'ready' })] })).ring).toBe(true);
  });

  it('never rings when the rush is taken away or a ticket leaves', () => {
    const known = after(board({ cooking: [ticket('a', { priority: 'rush' }), ticket('b')] }));
    expect(arrivals(known, board({ cooking: [ticket('a')] })).ring).toBe(false);
  });

  describe('with more tickets on the line than the board shows', () => {
    const full = (cooking: TicketOut[], count: number, truncated = true) => board({ cooking, cooking_count: count, truncated });
    const known = after(full([ticket('a'), ticket('b')], 5));

    it('stays quiet when one that was waiting its turn comes into view', () => {
      expect(arrivals(known, full([ticket('b'), ticket('c')], 4)).ring).toBe(false);
    });

    it('stays quiet when the last ones come into view and the board shows them all', () => {
      expect(arrivals(known, full([ticket('b'), ticket('c'), ticket('d')], 3, false)).ring).toBe(false);
    });

    it('rings for a new one, although it is behind the ones shown', () => {
      expect(arrivals(known, full([ticket('a'), ticket('b')], 6)).ring).toBe(true);
    });

    it('stays quiet when the pass recalls one', () => {
      const before = after(board({ cooking: [ticket('a')], cooking_count: 5, ready: [ticket('b', { status: 'ready' })], truncated: true }));
      expect(arrivals(before, full([ticket('b'), ticket('a')], 6)).ring).toBe(false);
    });

    it('rings for one behind the ones shown that turns rush', () => {
      expect(arrivals(known, full([ticket('e', { priority: 'rush' }), ticket('a')], 5)).ring).toBe(true);
    });
  });
});

describe('the station of this device', () => {
  it('is every station until one is chosen, and is remembered', () => {
    expect(rememberedStation()).toBe('');
    rememberStation('st-grill');
    expect(localStorage.getItem(STATION_KEY)).toBe('st-grill');
    expect(rememberedStation()).toBe('st-grill');
    rememberStation('');
    expect(rememberedStation()).toBe('');
  });
});

// KITCHEN-F06: a menu is the run of its dishes under its header; a dish ordered on its own is
// itself. Two menus of the same name on one ticket are two menus (two lines of the check).
describe('groupMenus', () => {
  const dish = (id: string, menu: string | null, name = 'MENU') =>
    item(id, { menu_line_id: menu, menu_name: menu ? name : '' });

  it('gathers the dishes of each menu under it, and leaves the dishes on their own as they are', () => {
    const groups = groupMenus([dish('a1', 'm1'), dish('a2', 'm1'), dish('b1', 'm2'), dish('c1', null), dish('c2', null)]);
    expect(groups.map((g) => [g.menu?.lineId ?? null, g.menu?.name ?? '', g.items.map((i) => i.id)])).toEqual([
      ['m1', 'MENU', ['a1', 'a2']],
      ['m2', 'MENU', ['b1']],
      [null, '', ['c1']],
      [null, '', ['c2']],
    ]);
  });

  it('gives nothing for a ticket with no dishes', () => {
    expect(groupMenus([])).toEqual([]);
  });
});
