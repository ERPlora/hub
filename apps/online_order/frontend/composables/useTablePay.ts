// The table's check on its page (ONLINE_ORDER-F06), kept up to date on its own (`useTableCheck`), and paying it by card
// (REDSYS-F03, REDSYS-F04). The page creates it as it opens, so the check and the payment this phone started are read
// alongside the menu, not after it. The check is also read again when the customer comes back to the page, when a
// payment is decided and when a payment was refused. «Pay by card» leaves for Redsys's page with the form the Hub
// signed; only the bank's notice decides the payment.
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { onScopeDispose, type Ref, ref, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { postToBank } from '../lib/redsys-form';
import { useTableCheck } from './useTableCheck';
import { useTablePayment } from './useTablePayment';

/** Runs `read` when the customer comes back to the page. Back from the bank's page with the browser's back button, the
 *  page comes back as it was left, `paying`: it lets them pay again. */
function onComingBack(read: () => void, paying: Ref<boolean>): void {
  const onVisible = (): void => {
    if (document.visibilityState === 'visible') read();
  };
  const onShow = (event: PageTransitionEvent): void => {
    if (event.persisted) paying.value = false;
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pageshow', onShow);
  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('pageshow', onShow);
  });
}

export function useTablePay(api: ApiClient, code: string) {
  const { t } = useBaseI18n();
  const { payment, late, reconnecting, track } = useTablePayment(api, code);
  const { check, shown, offered, loading, failed, stale, load, reread } = useTableCheck(api, code);
  const paying = ref(false);
  const payError = ref<string | null>(null);

  async function pay(): Promise<void> {
    const toPay = offered.value;
    if (!toPay?.order_id || toPay.version === null) return;
    paying.value = true;
    payError.value = null;
    try {
      const started = await api.call('online_order.public.pay', { code, order_id: toPay.order_id, version: toPay.version });
      track(started.id);
      // It keeps waiting: the browser is leaving for the bank's page.
      postToBank(started.url, started.fields);
    } catch (error) {
      paying.value = false;
      const answered = error instanceof ApiError && error.status > 0;
      payError.value = answered ? error.message : t('online_order.check.offline');
      if (answered && error.status === 409) void load();
    }
  }

  watch(
    () => payment.value?.status,
    (now, before) => {
      if (before && now !== before) void load();
    },
  );
  onComingBack(() => void load(), paying);
  return { check, shown, offered, loading, failed, stale, load, reread, pay, paying, payError, payment, late, reconnecting };
}

export type TablePay = ReturnType<typeof useTablePay>;
