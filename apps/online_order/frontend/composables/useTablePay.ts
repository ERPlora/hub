// Paying the table's check by card from its page (REDSYS-F03, REDSYS-F04). The page creates it as it opens, so the check
// and the payment this phone started are read alongside the menu, not after it. «Pay by card» leaves for Redsys's page
// with the form the Hub signed; only the bank's notice decides the payment. The check is read again when it may have
// changed: when the customer comes back to the page, when a payment is decided and when a payment was refused.
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { computed, onScopeDispose, type Ref, ref, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { postToBank } from '../lib/redsys-form';
import type { TableCheckOut } from '../operations/table-payment';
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
  const check = ref<TableCheckOut | null>(null);
  const loading = ref(false);
  const failed = ref(false);
  const paying = ref(false);
  const payError = ref<string | null>(null);
  const { payment, late, reconnecting, track } = useTablePayment(api, code);
  const offered = computed(() => (check.value?.payable ? check.value : null));

  async function load(): Promise<void> {
    loading.value = true;
    failed.value = false;
    try {
      check.value = await api.call('online_order.public.check', { code });
    } catch (error) {
      // A QR that no longer opens the table is the menu's to say.
      failed.value = !(error instanceof ApiError && error.code === 'online_order.qr_not_active');
    } finally {
      loading.value = false;
    }
  }

  async function pay(): Promise<void> {
    const shown = offered.value;
    if (!shown?.order_id || shown.version === null) return;
    paying.value = true;
    payError.value = null;
    try {
      const started = await api.call('online_order.public.pay', { code, order_id: shown.order_id, version: shown.version });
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
  void load();
  return { check, offered, loading, failed, load, pay, paying, payError, payment, late, reconnecting };
}

export type TablePay = ReturnType<typeof useTablePay>;
