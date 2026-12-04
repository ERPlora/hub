<script setup lang="ts">
// «Your payment» (REDSYS-F04): the payment this phone started from its table, back from the bank, with its amount, how
// it went and what that means for the customer. A part returned later by the staff leaves it confirmed: the check was
// paid.
import { formatMoney, type Money } from '@erplora/ui/components';
import { IonItem, IonLabel, IonList, IonListHeader, IonNote, IonSpinner } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { TablePaymentOut, TablePaymentStatus } from '../operations/table-payment';

const props = defineProps<{ payment: TablePaymentOut; money: Money | undefined; late: boolean; reconnecting: boolean }>();

const SAID: Record<TablePaymentStatus, { heading: string; message?: string }> = {
  unconfirmed: { heading: 'online_order.payment.unconfirmed' },
  paid: { heading: 'online_order.payment.paid', message: 'online_order.payment.paidMessage' },
  partly_refunded: { heading: 'online_order.payment.paid', message: 'online_order.payment.paidMessage' },
  not_paid: { heading: 'online_order.payment.notPaid', message: 'online_order.payment.notPaidMessage' },
  refund_pending: { heading: 'online_order.payment.returning', message: 'online_order.payment.returnedMessage' },
  refunded: { heading: 'online_order.payment.returned', message: 'online_order.payment.returnedMessage' },
  test: { heading: 'online_order.payment.test', message: 'online_order.payment.testMessage' },
};

const { t, locale } = useBaseI18n();
const said = computed(() => SAID[props.payment.status]);
const message = computed(() =>
  props.payment.status === 'unconfirmed' && props.late ? 'online_order.payment.late' : said.value.message,
);
const busy = computed(() => props.payment.status === 'unconfirmed' || props.payment.status === 'refund_pending');
</script>

<template>
  <ion-list
    lines="inset"
    data-testid="oo-payment"
  >
    <ion-list-header>{{ t('online_order.payment.title') }}</ion-list-header>
    <ion-item
      data-testid="oo-payment-status"
      :data-status="payment.status"
    >
      <ion-spinner
        v-if="busy"
        slot="start"
        name="crescent"
        data-testid="oo-payment-busy"
      />
      <ion-label
        class="ion-text-wrap"
        role="status"
      >
        <h3>{{ t(said.heading) }}</h3>
        <p v-if="message">
          {{ t(message) }}
        </p>
      </ion-label>
      <ion-note slot="end">
        {{ formatMoney(payment.amount, locale, money) }}
      </ion-note>
    </ion-item>
    <ion-item
      v-if="reconnecting"
      lines="none"
      role="status"
      data-testid="oo-payment-reconnecting"
    >
      <ion-label>{{ t('online_order.orders.reconnecting') }}</ion-label>
    </ion-item>
  </ion-list>
</template>
