<script setup lang="ts">
// The orders a customer's phone sent from its table's page or the pickup page (ONLINE_ORDER-F06, F11), newest first:
// what each asks for, its total, when it was sent and its status, with what that status means for the customer.
import { formatDateTime, formatMoney, type Money, StatusPill, type StatusPillTone } from '@erplora/ui/components';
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

const { t, locale } = useBaseI18n();

/** What its status means for the customer: an accepted pickup order is not on a table's check, it is paid on pickup. */
function meaning(order: PublicOrderOut): string {
  if (order.status === 'accepted' && order.pickup_at !== null) return t('online_order.sent.acceptedPickupMessage');
  return t(STATUS[order.status].message);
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
        <h3>{{ orderSummary(order.lines) }}</h3>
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
