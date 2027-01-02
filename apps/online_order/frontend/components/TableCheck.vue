<script setup lang="ts">
// The table's check at the top of its page (ONLINE_ORDER-F06), whoever rang up what it has: «See the check» opens «Your
// check», read again then, where the customer pays it by card when they may (REDSYS-F03, REDSYS-F04), and back from the
// bank «Your payment» says how the payment went. What it shows the page reads as it opens and keeps up to date
// (`useTablePay`); here the check is also read again when the restaurant accepts an order of the table.
import { formatMoney, InlineFeedback, type Money } from '@erplora/ui/components';
import { IonButton, IonText } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { TablePay } from '../composables/useTablePay';
import type { PublicOrderOut } from '../../../../frontend/generated/operation-types/online_order';
import CheckSheet from './CheckSheet.vue';
import TablePayment from './TablePayment.vue';

const props = defineProps<{ pay: TablePay; money: Money | undefined; orders: PublicOrderOut[] }>();
const { t, locale } = useBaseI18n();
const { check, shown, loading, failed, stale, load, reread, paying, payError, payment, late, reconnecting } = props.pay;
const sheetOpen = ref(false);
const total = computed(() => formatMoney(shown.value?.total ?? 0, locale.value, props.money));

function openCheck(): void {
  payError.value = null;
  sheetOpen.value = true;
  void load();
}

// Nothing left on the check, the sheet has nothing to show; a refusal stays to be read.
watch(check, (now) => {
  if (sheetOpen.value && !now?.lines.length && !payError.value && !failed.value) sheetOpen.value = false;
});
watch(
  () => props.orders.filter((order) => order.status === 'accepted').length,
  () => void reread(),
);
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
    v-if="shown"
    class="ion-margin-top"
    expand="block"
    fill="outline"
    data-testid="oo-check-view"
    @click="openCheck"
  >
    {{ t('online_order.check.view', { total }) }}
  </ion-button>
  <ion-text
    v-if="shown && stale"
    color="medium"
  >
    <p
      role="status"
      data-testid="oo-check-reconnecting"
    >
      {{ t('online_order.orders.reconnecting') }}
    </p>
  </ion-text>
  <CheckSheet
    v-model:open="sheetOpen"
    :check="check"
    :money="money"
    :loading="loading"
    :failed="failed"
    :pay-error="payError"
    :paying="paying"
    @pay="pay.pay"
    @retry="load"
  />
</template>
