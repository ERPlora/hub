<script setup lang="ts">
// The orders a table's customers sent from its QR that wait (ONLINE_ORDER-F05), opened from the table in «Choose table»
// without leaving the till: each one a comanda with its total, when it came in and its dishes. «Accept» and «Reject»
// call Online orders by the name of its operations, the ones of its list and of the assistant, with the server's own
// session; «Reject» asks first, as it cannot be undone. A refusal stays in the sheet in the server's words. The sheet
// closes once the table has nothing waiting, and hands up the table's check if one of its orders was accepted here.
import { formatDateTime, orderTicketQuantity, useConfirm } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { HubIcon, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonButton, IonCard, IonCardHeader, IonItem, IonLabel, IonList, IonSpinner, IonText, IonThumbnail } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useBusinessZone } from '../../../../../base/frontend/lib/zone';
import type { WaitingOrder } from '../../composables/pos/useWaitingOrders';
import { useMoneyText } from '../../composables/useMoneyText';
import { useLocale, useT } from '../../composables/useT';
import { refusal } from '../../lib/refusal';
import PosSheet from './PosSheet.vue';
import PosSheetRefusal from './PosSheetRefusal.vue';

const props = defineProps<{ orders: WaitingOrder[] }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ accepted: [checkId: string] }>();

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const money = useMoneyText();
const session = useSession();
const { confirm } = useConfirm();
const canDecide = computed(() => session.can('online_order.change_order'));
const failure = shallowRef<string | null>(null);

const title = computed(() => {
  const order = props.orders[0];
  if (!order) return '';
  return order.zone_name
    ? t('sale.pos.table.chipInZone', { number: order.number, zone: order.zone_name })
    : t('sale.pos.table.chip', { number: order.number });
});

/** The orders decided here: the list may still show them for a moment. */
const decided = shallowRef<readonly string[]>([]);
const waiting = computed(() => props.orders.filter((order) => !decided.value.includes(order.id)).length);
/** The table's check, once one of its orders was accepted here. */
let check: string | null = null;

/** With nothing of the table waiting any longer, the sheet closes and the till takes the table's check. */
function finish(): void {
  if (waiting.value) return;
  open.value = false;
  if (check) emit('accepted', check);
  check = null;
}
watch(waiting, finish);
watch(open, () => {
  failure.value = null;
  check = null;
});

const arrived = (order: WaitingOrder) =>
  t('sale.pos.table.order.arrived', { time: formatDateTime(order.created_at, locale.value, { timeZone: zone.value, only: 'time' }) });

const accept = useCommand('online_order.order.accept');
const reject = useCommand('online_order.order.reject');
/** The order being decided and how: both its buttons wait, the pressed one with its spinner. */
const deciding = shallowRef<{ id: string; accepting: boolean } | null>(null);
const spins = (order: WaitingOrder, accepting: boolean) =>
  deciding.value?.id === order.id && deciding.value.accepting === accepting;

async function decide(order: WaitingOrder, accepting: boolean): Promise<void> {
  if (deciding.value) return;
  failure.value = null;
  if (!accepting) {
    const yes = await confirm({
      title: t('sale.pos.table.order.rejectTitle', { number: order.number }),
      message: t('sale.pos.table.order.rejectMessage'),
      confirmLabel: t('sale.pos.table.order.reject'),
      tone: 'danger',
    });
    if (!yes) return;
  }
  deciding.value = { id: order.id, accepting };
  try {
    const done = await (accepting ? accept : reject).run({ id: order.id });
    toastSuccess(t(`sale.pos.table.order.${accepting ? 'accepted' : 'rejected'}`, { number: order.number }));
    check = done.sale_order_id ?? check;
    decided.value = [...decided.value, order.id];
    finish();
  } catch (error) {
    const fallback = t('sale.pos.table.order.failed');
    failure.value = refusal(error, fallback)?.message ?? fallback;
  } finally {
    deciding.value = null;
  }
}
</script>

<template>
  <PosSheet
    v-model:open="open"
    :title="title"
    testid="pos-table-order"
  >
    <article
      v-for="order in orders"
      :key="order.id"
      class="ep-order-ticket"
      :data-testid="`pos-table-order-${order.id}`"
    >
      <ion-card class="ep-order-ticket__card ep-surface">
        <ion-card-header class="ep-order-ticket__head">
          <ion-item
            class="ep-order-ticket__headline"
            lines="none"
          >
            <ion-thumbnail
              slot="start"
              class="ep-order-ticket__icon"
            >
              <HubIcon name="ion:qr-code-outline" />
            </ion-thumbnail>
            <ion-label class="ep-order-ticket__title">
              <span
                class="ep-order-ticket__label"
                :data-testid="`pos-table-order-${order.id}-total`"
              >{{ $t('sale.pos.table.order.total') }} {{ money(order.total) }}</span>
              <span
                class="ep-order-ticket__waiter"
                :data-testid="`pos-table-order-${order.id}-time`"
              >{{ arrived(order) }}</span>
            </ion-label>
          </ion-item>
        </ion-card-header>
        <ion-list class="ep-order-ticket__body">
          <ion-item
            v-for="(line, index) in order.lines"
            :key="index"
            class="ep-order-ticket__dish"
            lines="full"
            :data-testid="`pos-table-order-${order.id}-line-${index}`"
          >
            <ion-text
              slot="start"
              class="ep-order-ticket__qty"
            >
              {{ orderTicketQuantity(line.quantity, line.unit, locale) }}
            </ion-text>
            <ion-label class="ep-order-ticket__dish-body">
              <span class="ep-order-ticket__name">{{ line.name }}</span>
              <span
                v-if="line.picks.length"
                class="ep-order-ticket__modifiers"
              >{{ line.picks.join(', ') }}</span>
              <span
                v-if="line.notes"
                class="ep-order-ticket__dish-note"
              >{{ line.notes }}</span>
            </ion-label>
          </ion-item>
        </ion-list>
        <div
          v-if="canDecide"
          class="ep-order-ticket__foot"
        >
          <ion-button
            v-for="accepting in [false, true]"
            :key="String(accepting)"
            class="ep-order-ticket__step"
            :fill="accepting ? 'solid' : 'outline'"
            :color="accepting ? 'success' : 'danger'"
            :disabled="!!deciding || decided.includes(order.id)"
            :data-testid="`pos-table-order-${order.id}-${accepting ? 'accept' : 'reject'}`"
            @click="decide(order, accepting)"
          >
            <ion-spinner
              v-if="spins(order, accepting)"
              slot="start"
              name="crescent"
            />
            {{ $t(`sale.pos.table.order.${accepting ? 'accept' : 'reject'}`) }}
          </ion-button>
        </div>
      </ion-card>
    </article>
    <template
      v-if="failure"
      #foot
    >
      <PosSheetRefusal
        :error="failure"
        testid="pos-table-order-error"
      />
    </template>
  </PosSheet>
</template>
