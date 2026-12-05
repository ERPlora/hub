// The orders a customer's phone sent from its table's page (ONLINE_ORDER-F06), read through base's public door. The
// page has no session to open a live stream with, so it reads them again every few seconds while one is pending and
// when the tab comes back. Their ids live in the tab's session storage by the table's code (without one, those ordered
// ahead): reloading keeps them.
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { computed, ref } from 'vue';

import type { PublicOrderOut, PublicSentOut } from '../operations';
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

export function useSentOrders(api: ApiClient, code: string | undefined, storage: Storage = globalThis.sessionStorage) {
  const key = `online_order.sent.${code ?? 'pickup'}`;
  const where = code ? { code } : {};
  let ids = stored(storage, key);
  const orders = ref<PublicOrderOut[]>([]);
  const notActive = ref(false);
  const reconnecting = ref(false);
  let reading = false;
  let readAgain = false;

  function forget(): void {
    notActive.value = true;
    orders.value = [];
    ids = [];
    storage.removeItem(key);
  }

  async function read(): Promise<void> {
    if (reading) {
      readAgain = true;
      return;
    }
    if (!ids.length || notActive.value) return;
    reading = true;
    try {
      orders.value = (await api.call('online_order.public.orders', { ...where, ids })).orders;
      reconnecting.value = false;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'online_order.qr_not_active') forget();
      else reconnecting.value = true;
    } finally {
      reading = false;
    }
    if (readAgain) {
      readAgain = false;
      await read();
    }
  }

  function track(sent: PublicSentOut): void {
    ids = [...ids, sent.id].slice(-MAX_SENT);
    storage.setItem(key, JSON.stringify(ids));
    void read();
  }

  rereadWhile(
    computed(() => reconnecting.value || orders.value.some((order) => order.status === 'pending')),
    () => void read(),
  );
  void read();
  return { orders, notActive, reconnecting, track };
}
