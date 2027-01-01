// The orders a customer's phone sent from its table's page (ONLINE_ORDER-F06), read through base's public door. The
// page has no session to open a live stream with, so it reads them again every few seconds while one is pending and
// when the tab comes back. Their ids live in the tab's session storage by the table's code (without one, those ordered
// ahead): reloading keeps them. A table's phone keeps there too what each order had in its basket, which cancelling
// the order while it is pending gives back (ONLINE_ORDER-F19).
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { computed, ref } from 'vue';

import type { BasketLine } from '../lib/basket';
import { sentBaskets } from '../lib/sent-baskets';
import type { PublicOrderOut, PublicSentOut } from '../../../../frontend/generated/operation-types/online_order';
import { rereadWhile } from './rereadWhile';

/** The most ids one read takes (`MAX_SENT` of schemas/): the newest the phone sent. */
export const MAX_SENT = 50;

function stored(storage: Storage, key: string): string[] {
  try {
    const ids: unknown = JSON.parse(storage.getItem(key) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string').slice(-MAX_SENT) : [];
  } catch {
    return [];
  }
}

/** `load`, when `ready`, one at a time: asked again while it runs, it runs once more right after, not in parallel. */
function oneAtATime(ready: () => boolean, load: () => Promise<void>): () => Promise<void> {
  let running = false;
  let again = false;
  const run = async (): Promise<void> => {
    if (!ready()) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      await load();
    } finally {
      running = false;
    }
    if (again) {
      again = false;
      await run();
    }
  };
  return run;
}

const qrGone = (error: unknown) => error instanceof ApiError && error.code === 'online_order.qr_not_active';

export function useSentOrders(api: ApiClient, code: string | undefined, storage: Storage = globalThis.sessionStorage) {
  const key = `online_order.sent.${code ?? 'pickup'}`;
  const baskets = code ? sentBaskets(storage, code) : null;
  const where = code ? { code } : {};
  let ids = stored(storage, key);
  const orders = ref<PublicOrderOut[]>([]);
  const notActive = ref(false);
  const reconnecting = ref(false);

  function forget(): void {
    notActive.value = true;
    orders.value = [];
    ids = [];
    storage.removeItem(key);
    baskets?.forget();
  }

  const read = oneAtATime(() => ids.length > 0 && !notActive.value, async () => {
    try {
      orders.value = (await api.call('online_order.public.orders', { ...where, ids })).orders;
      reconnecting.value = false;
    } catch (error) {
      if (qrGone(error)) forget();
      else reconnecting.value = true;
    }
  });

  function track(sent: PublicSentOut, basket: readonly BasketLine[] = []): void {
    ids = [...ids, sent.id].slice(-MAX_SENT);
    storage.setItem(key, JSON.stringify(ids));
    baskets?.keep(sent.id, basket);
    void read();
  }

  /** Cancels the table's order `id` while nobody has decided it, and gives back what its basket had. A refusal reads
   *  the orders again, so their real status shows, and is thrown. */
  async function cancel(id: string): Promise<BasketLine[]> {
    try {
      await api.call('online_order.public.cancel', { code: code ?? '', id });
    } catch (error) {
      if (qrGone(error)) forget();
      else void read();
      throw error;
    }
    void read();
    return baskets?.take(id) ?? [];
  }

  rereadWhile(
    computed(() => reconnecting.value || orders.value.some((order) => order.status === 'pending')),
    () => void read(),
  );
  void read();
  return { orders, notActive, reconnecting, track, cancel };
}
