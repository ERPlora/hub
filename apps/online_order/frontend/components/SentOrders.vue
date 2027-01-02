<script setup lang="ts">
// The orders a customer's phone sent from its table's page or the page to order ahead (ONLINE_ORDER-F06, F11, F16),
// newest first: what each asks for, when it is delivered if it is for delivery, its total, when it was sent and its
// status, with what that status means for the customer. On a table's page a pending one can be cancelled from its row
// (ONLINE_ORDER-F19): the page asks first and does it.
import { formatDateTime, formatMoney, formatTimeOfDay, type Money, StatusPill, type StatusPillTone } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonListHeader, IonNote, IonSpinner } from '@ionic/vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { orderSummary } from '../lib/order-summary';
import type { PublicOrderOut } from '../../../../frontend/generated/operation-types/online_order';

const props = withDefaults(
  defineProps<{
    orders: PublicOrderOut[];
    money: Money | undefined;
    /** The business's clock, from the public door: a visitor has no session to read it with. */
    timeZone: string | undefined;
    reconnecting: boolean;
    /** A pending order can be cancelled: on a table's page. */
    cancellable?: boolean;
    /** The order being cancelled, by its id. */
    cancelling?: string | null;
    /** Why the last cancellation did not go through. */
    error?: string | null;
  }>(),
  { cancellable: false, cancelling: null, error: null },
);
defineEmits<{ cancel: [order: PublicOrderOut] }>();

const STATUS: Record<PublicOrderOut['status'], { label: string; message: string; tone: StatusPillTone }> = {
  pending: { label: 'online_order.sent.pending', message: 'online_order.sent.pendingMessage', tone: 'warning' },
  accepted: { label: 'online_order.sent.accepted', message: 'online_order.sent.acceptedMessage', tone: 'success' },
  rejected: { label: 'online_order.sent.rejected', message: 'online_order.sent.rejectedMessage', tone: 'danger' },
  cancelled: { label: 'online_order.sent.cancelled', message: 'online_order.sent.cancelledMessage', tone: 'neutral' },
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
  return `${formatMoney(order.total, locale.value, props.money)} · ${formatDateTime(order.created_at, locale.value, { timeZone: props.timeZone })}`;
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
      <ion-button
        v-if="cancellable && order.status === 'pending'"
        slot="end"
        fill="clear"
        color="danger"
        :aria-label="t('online_order.sent.cancel')"
        :title="t('online_order.sent.cancel')"
        :disabled="cancelling !== null"
        :data-testid="`oo-sent-cancel-${order.id}`"
        @click="$emit('cancel', order)"
      >
        <ion-spinner
          v-if="cancelling === order.id"
          slot="icon-only"
          name="crescent"
        />
        <HubIcon
          v-else
          slot="icon-only"
          name="ion:close-outline"
        />
      </ion-button>
    </ion-item>
    <ion-item
      v-if="error"
      lines="none"
      role="alert"
      data-testid="oo-sent-cancel-error"
    >
      <ion-label
        color="danger"
        class="ion-text-wrap"
      >
        {{ error }}
      </ion-label>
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
