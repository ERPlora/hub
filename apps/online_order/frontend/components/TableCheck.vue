<script setup lang="ts">
// The table's check at the top of its page (REDSYS-F03, REDSYS-F04), when the customer may pay it by card: «See the
// check» opens «Your check» and «Pay by card» leaves for Redsys's page with the form the Hub signed. Only the bank's
// notice decides the payment, so back from the bank «Your payment» reads how it went. The check is read again when it
// may have changed: on opening it, when the customer comes back to the page, when the restaurant accepts an order of the
// table, when a payment is decided and when a payment was refused.
import { formatMoney, InlineFeedback, type Money } from '@erplora/ui/components';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { IonButton } from '@ionic/vue';
import { computed, onScopeDispose, ref, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useTablePayment } from '../composables/useTablePayment';
import { postToBank } from '../lib/redsys-form';
import type { PublicOrderOut } from '../operations';
import type { TableCheckOut } from '../operations/table-payment';
import CheckSheet from './CheckSheet.vue';
import TablePayment from './TablePayment.vue';

const props = defineProps<{ api: ApiClient; money: Money | undefined; code: string; orders: PublicOrderOut[] }>();
const { t, locale } = useBaseI18n();

const check = ref<TableCheckOut | null>(null);
const loading = ref(false);
const failed = ref(false);
const sheetOpen = ref(false);
const paying = ref(false);
const payError = ref<string | null>(null);
const { payment, late, reconnecting, track } = useTablePayment(props.api, props.code);
const offered = computed(() => (check.value?.payable ? check.value : null));
const total = computed(() => formatMoney(offered.value?.total ?? 0, locale.value, props.money));

async function load(): Promise<void> {
  loading.value = true;
  failed.value = false;
  try {
    check.value = await props.api.call('online_order.public.check', { code: props.code });
  } catch (error) {
    // A QR that no longer opens the table is the menu's to say.
    failed.value = !(error instanceof ApiError && error.code === 'online_order.qr_not_active');
  } finally {
    loading.value = false;
  }
}

function openCheck(): void {
  payError.value = null;
  sheetOpen.value = true;
  void load();
}

async function pay(): Promise<void> {
  const shown = offered.value;
  if (!shown?.order_id || shown.version === null) return;
  paying.value = true;
  payError.value = null;
  try {
    const started = await props.api.call('online_order.public.pay', {
      code: props.code,
      order_id: shown.order_id,
      version: shown.version,
    });
    track(started.id);
    // The button keeps waiting: the browser is leaving for the bank's page.
    postToBank(started.url, started.fields);
  } catch (error) {
    paying.value = false;
    const answered = error instanceof ApiError && error.status > 0;
    payError.value = answered ? error.message : t('online_order.check.offline');
    if (answered && error.status === 409) void load();
  }
}

// Nothing left to pay, the sheet has nothing to show; a refusal stays to be read.
watch(check, (now) => {
  if (sheetOpen.value && !now?.payable && !payError.value && !failed.value) sheetOpen.value = false;
});
watch(
  () => props.orders.filter((order) => order.status === 'accepted').length,
  () => void load(),
);
watch(
  () => payment.value?.status,
  (now, before) => {
    if (before && now !== before) void load();
  },
);

const onVisible = (): void => {
  if (document.visibilityState === 'visible') void load();
};
// Back from the bank's page with the browser's back button, the page comes back as it was left: waiting.
const onShow = (event: PageTransitionEvent): void => {
  if (event.persisted) paying.value = false;
};
document.addEventListener('visibilitychange', onVisible);
window.addEventListener('pageshow', onShow);
onScopeDispose(() => {
  document.removeEventListener('visibilitychange', onVisible);
  window.removeEventListener('pageshow', onShow);
});
void load();
</script>

<template>
  <TablePayment
    v-if="payment"
    :payment="payment"
    :money="money"
    :late="late"
    :reconnecting="reconnecting"
  />
  <InlineFeedback
    v-if="failed && !check && !sheetOpen"
    tone="danger"
    role="alert"
    data-testid="oo-check-load-error"
  >
    {{ t('online_order.check.loadError') }}
    <template #actions>
      <ion-button
        fill="clear"
        data-testid="oo-check-load-retry"
        @click="load"
      >
        {{ t('online_order.menu.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>
  <ion-button
    v-if="offered"
    expand="block"
    fill="outline"
    data-testid="oo-check-view"
    @click="openCheck"
  >
    {{ t('online_order.check.view', { total }) }}
  </ion-button>
  <CheckSheet
    v-model:open="sheetOpen"
    :check="check"
    :money="money"
    :loading="loading"
    :failed="failed"
    :pay-error="payError"
    :paying="paying"
    @pay="pay"
    @retry="load"
  />
</template>
