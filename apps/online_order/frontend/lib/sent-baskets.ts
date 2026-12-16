// What a table's phone had in its basket when it sent each order, kept in the tab's session storage by the order's id:
// cancelling the order puts it back in the basket (ONLINE_ORDER-F19). Only the newest ones are kept.
import type { BasketLine } from './basket';

/** The most orders whose basket is kept: as many as the phone asks about (`MAX_SENT` of useSentOrders). */
export const MAX_BASKETS = 50;

function stored(storage: Storage, key: string): Record<string, BasketLine[]> {
  try {
    const kept: unknown = JSON.parse(storage.getItem(key) ?? '{}');
    return kept && typeof kept === 'object' && !Array.isArray(kept) ? (kept as Record<string, BasketLine[]>) : {};
  } catch {
    return {};
  }
}

/** The baskets of the orders sent from the table whose QR carries `code`. */
export function sentBaskets(storage: Storage, code: string) {
  const key = `online_order.basket.${code}`;
  return {
    keep(id: string, lines: readonly BasketLine[]): void {
      const kept = Object.entries(stored(storage, key)).filter(([sent]) => sent !== id);
      storage.setItem(key, JSON.stringify(Object.fromEntries([...kept, [id, lines]].slice(-MAX_BASKETS))));
    },
    /** What the order `id` had; from then on, nothing. */
    take(id: string): BasketLine[] {
      const { [id]: lines, ...rest } = stored(storage, key);
      storage.setItem(key, JSON.stringify(rest));
      return Array.isArray(lines) ? lines : [];
    },
    forget(): void {
      storage.removeItem(key);
    },
  };
}
