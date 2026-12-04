<script setup lang="ts">
// The table's check at the top of its page (REDSYS-F03, REDSYS-F04), when the customer may pay it by card: «See the
// check» opens «Your check», read again then, and back from the bank «Your payment» says how the payment went. What it
// shows the page reads as it opens (`useTablePay`); here the check is also read again when the restaurant accepts an
// order of the table.
import { formatMoney, InlineFeedback, type Money } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { TablePay } from '../composables/useTablePay';
import type { PublicOrderOut } from '../operations';
import CheckSheet from './CheckSheet.vue';
import TablePayment from './TablePayment.vue';

const props = defineProps<{ pay: TablePay; money: Money | undefined; orders: PublicOrderOut[] }>();
const { t, locale } = useBaseI18n();
const { check, offered, loading, failed, load, paying, payError, payment, late, reconnecting } = props.pay;
const sheetOpen = ref(false);
const total = computed(() => formatMoney(offered.value?.total ?? 0, locale.value, props.money));

function openCheck(): void {
  payError.value = null;
  sheetOpen.value = true;
  void load();
}

// Nothing left to pay, the sheet has nothing to show; a refusal stays to be read.
watch(check, (now) => {
  if (sheetOpen.value && !now?.payable && !payError.value && !failed.value) sheetOpen.value = false;
});
watch(
  () => props.orders.filter((order) => order.status === 'accepted').length,
  () => void load(),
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
    v-if="offered"
    class="ion-margin-top"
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
    @pay="pay.pay"
    @retry="load"
  />
</template>
