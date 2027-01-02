// The payment a customer's phone started from its table's page (REDSYS-F04), read through base's public door. Its id lives
// in the tab's session storage by the table's code: back from the bank, in the same tab, or after a reload, the page finds
// it. Only the bank's signed notice decides it, so the page reads it again while it waits for that notice or for its
// money to be returned.
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { computed, onScopeDispose, ref, watch } from 'vue';

import type { TablePaymentOut } from '../../../../frontend/generated/operation-types/online_order';
import { rereadWhile } from './rereadWhile';

/** How long the page waits for the bank's confirmation before telling the customer to check with the staff. */
export const CONFIRMATION_WAIT_MS = 120_000;
const WAITING: readonly TablePaymentOut['status'][] = ['unconfirmed', 'refund_pending'];
/** The door answers so for a payment it does not know or a QR that no longer opens the table. */
const FORGOTTEN = new Set(['online_order.payment_not_found', 'online_order.qr_not_active']);

/** Raises `late` once the payment shown, unconfirmed since `since`, has gone `CONFIRMATION_WAIT_MS` from its start, so a
 *  reload does not count again; never later than that from when the page sees it, whatever the phone's clock says.
 *  Lowers it as soon as the payment stops being unconfirmed. */
function lateAfterWaiting(since: Readonly<{ value: string | null }>) {
  const late = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(
    () => since.value,
    (started) => {
      clearTimeout(timer);
      late.value = false;
      if (started === null) return;
      const left = Math.min(CONFIRMATION_WAIT_MS, Date.parse(started) + CONFIRMATION_WAIT_MS - Date.now());
      timer = setTimeout(() => (late.value = true), Math.max(0, left));
    },
  );
  onScopeDispose(() => clearTimeout(timer));
  return late;
}

export function useTablePayment(api: ApiClient, code: string, storage: Storage = globalThis.sessionStorage) {
  const key = `online_order.payment.${code}`;
  let id = storage.getItem(key);
  const payment = ref<TablePaymentOut | null>(null);
  const reconnecting = ref(false);

  function forget(): void {
    id = null;
    payment.value = null;
    reconnecting.value = false;
    storage.removeItem(key);
  }

  async function read(): Promise<void> {
    const asked = id;
    if (!asked) return;
    try {
      const read = await api.call('online_order.public.payment', { code, id: asked });
      if (asked !== id) return;
      payment.value = read;
      reconnecting.value = false;
    } catch (error) {
      if (asked !== id) return;
      if (error instanceof ApiError && FORGOTTEN.has(error.code)) forget();
      else reconnecting.value = true;
    }
  }

  /** The payment the customer is leaving to pay: the one the page shows from now on. */
  function track(started: string): void {
    id = started;
    storage.setItem(key, started);
    void read();
  }

  const status = computed(() => payment.value?.status);
  rereadWhile(
    computed(() => reconnecting.value || (!!status.value && WAITING.includes(status.value))),
    () => void read(),
  );
  const late = lateAfterWaiting(computed(() => (payment.value?.status === 'unconfirmed' ? payment.value.started_at : null)));
  void read();
  return { payment, late, reconnecting, track };
}
