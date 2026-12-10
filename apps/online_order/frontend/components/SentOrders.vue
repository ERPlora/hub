<script setup lang="ts">
// The orders a customer's phone sent from its table's page or the page to order ahead (ONLINE_ORDER-F06, F11, F16),
// newest first: what each asks for, when it is delivered if it is for delivery, its total, when it was sent and its
// status, with what that status means for the customer.
import { formatDateTime, formatMoney, formatTimeOfDay, type Money, StatusPill, type StatusPillTone } from '@erplora/ui/components';
import { IonItem, IonLabel, IonList, IonListHeader, IonNote } from '@ionic/vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { orderSummary } from '../lib/order-summary';
import type { PublicOrderOut } from '../operations';

const props = defineProps<{ orders: PublicOrderOut[]; money: Money | undefined; reconnecting: boolean }>();

const STATUS: Record<PublicOrderOut['status'], { label: string; message: string; tone: StatusPillTone }> = {
  pending: { label: 'online_order.sent.pending', message: 'online_order.sent.pendingMessage', tone: 'warning' },
  accepted: { label: 'online_order.sent.accepted', message: 'online_order.sent.acceptedMessage', tone: 'success' },
  rejected: { label: 'online_order.sent.rejected', message: 'online_order.sent.rejectedMessage', tone: 'danger' },
};

/** What accepted means for an order ahead, by what it is for: it is on no table's check, and paid when the customer gets it. */
const ACCEPTED_AHEAD = {
  takeaway: 'online_order.sent.acceptedPickupMessage',
  delivery: 'online_order.sent.acceptedDeliveryMessage',
} as const;

const { t, locale } = useBaseI18n();

function meaning(order: PublicOrderOut): string {
  if (order.status === 'accepted' && order.channel !== 'dine_in') return t(ACCEPTED_AHEAD[order.channel]);
  return t(STATUS[order.status].message);
}

function deliveredAt(order: PublicOrderOut): string {
  return t('online_order.orders.deliveryAt', { time: formatTimeOfDay(order.time ?? '', locale.value) });
}

function sentAt(order: PublicOrderOut): string {
  return `${formatMoney(order.total, locale.value, props.money)} · ${formatDateTime(order.created_at, locale.value)}`;
}
</script>

<template>
  <ion-list
    lines="inset"
    data-testid="oo-sent-orders"
  >
    <ion-list-header>{{ t('online_order.sent.title') }}</ion-list-header>
    <ion-item
      v-for="order in orders"
      :key="order.id"
      :data-testid="`oo-sent-order-${order.id}`"
      :data-status="order.status"
    >
      <ion-label class="ion-text-wrap">
        <h3>{{ orderSummary(order.lines, locale) }}</h3>
        <p v-if="order.channel === 'delivery'">
          {{ deliveredAt(order) }}
        </p>
        <p>{{ sentAt(order) }}</p>
        <p>{{ meaning(order) }}</p>
      </ion-label>
      <ion-note slot="end">
        <StatusPill
          :label="t(STATUS[order.status].label)"
          :tone="STATUS[order.status].tone"
          :busy="order.status === 'pending'"
          dot
        />
      </ion-note>
    </ion-item>
    <ion-item
      v-if="reconnecting"
      lines="none"
      role="status"
      data-testid="oo-sent-reconnecting"
    >
      <ion-label>{{ t('online_order.orders.reconnecting') }}</ion-label>
    </ion-item>
  </ion-list>
</template>
