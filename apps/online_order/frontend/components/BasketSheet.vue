<script setup lang="ts">
// The order a customer is about to send from their table: each line with what goes with it, its note, one less and one
// more (a weight is typed in its unit), and its amount; the total; «Send order». The amounts are the menu's as the page
// shows them: the server prices the order again when it arrives. One less of a line of one takes it out. While the business takes no orders (outside
// its opening hours), it says so and «Send order» stays off. Ordered ahead (`ahead`), it also asks who orders, how and
// when, with the server's reason under each field. For delivery, the zone of the postal code adds its charge to the
// total, and «Send order» waits while the dishes do not reach the zone's minimum (the server prices both again). What is
// refused of a line is said under it.
import {
  EmptyState,
  FormModal,
  type FormModalError,
  formatMoney,
  InlineFeedback,
  type Money,
  QuantityStepper,
} from '@erplora/ui/components';
import { IonItem, IonLabel, IonList, IonNote } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { dishLabel } from '../../../sale/frontend/lib/comboChoice';
import { type AheadDetails, type Way, zoneFor } from '../lib/ahead';
import { basketTotal, type BasketLine, lineAmount, MAX_MEASURE, MAX_QUANTITY, PORTION_UNIT } from '../lib/basket';
import { lineField } from '../lib/refused-line';
import type { MenuZoneOut } from '../operations';
import AheadFields from './AheadFields.vue';

const props = defineProps<{
  lines: BasketLine[];
  money: Money | undefined;
  pending?: boolean;
  error?: FormModalError | null;
  closed?: boolean;
  /** Who orders ahead, how and when; none for a table's order. */
  ahead?: AheadDetails | null;
  /** The ways the business offers to order ahead now. */
  ways?: readonly Way[];
  /** Where the business delivers. */
  zones?: readonly MenuZoneOut[];
}>();
const open = defineModel<boolean>('open', { required: true });
defineEmits<{ quantity: [key: number, quantity: number]; send: []; 'update:ahead': [details: AheadDetails] }>();

const { t, locale } = useBaseI18n();
const money = (minor: number) => formatMoney(minor, locale.value, props.money);
const dishes = computed(() => basketTotal(props.lines));
const zone = computed(() =>
  props.ahead?.way === 'delivery' ? zoneFor(props.zones ?? [], props.ahead.postal_code) : undefined,
);
const total = computed(() => money(dishes.value + (zone.value?.delivery_fee ?? 0)));
const charge = computed(() =>
  zone.value?.delivery_fee
    ? t('online_order.delivery.fee', { amount: money(zone.value.delivery_fee) })
    : t('online_order.delivery.free'),
);
const belowMinimum = computed(() => !!zone.value && dishes.value < zone.value.min_order);

function picked(line: BasketLine): string {
  return line.picks.map((pick) => dishLabel({ product_name: pick.name, quantity: 1, modifiers: pick.options?.map((option) => option.name) })).join(', ');
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="t('online_order.order.title')"
    :submit-label="t('online_order.order.send')"
    :submit-disabled="!lines.length || closed || belowMinimum"
    :pending="pending"
    :error="error"
    size="md"
    testid="oo-order-sheet"
    @submit="$emit('send')"
  >
    <template #default="{ fieldErrors }">
      <InlineFeedback
        v-if="closed"
        answers
        tone="warning"
        data-testid="oo-order-closed"
        :heading="t('online_order.menu.closed')"
      >
        {{ t('online_order.menu.closedMessage') }}
      </InlineFeedback>
      <EmptyState
        v-if="!lines.length"
        icon="ion:cart-outline"
        :heading="t('online_order.order.empty')"
        :message="t('online_order.order.emptyMessage')"
        data-testid="oo-order-empty"
      />
      <!-- The order opens on its lines, not in a quantity field that would raise a phone's keyboard. -->
      <ion-list
        v-else
        lines="inset"
        data-autofocus
        tabindex="-1"
        data-testid="oo-order-lines"
      >
        <!-- Each line in a box with its reason, which goes as soon as something of that box changes. -->
        <div
          v-for="line in lines"
          :key="line.key"
        >
          <ion-item :data-testid="`oo-order-line-${line.key}`">
            <ion-label class="ion-text-wrap">
              <h3>{{ line.name }}</h3>
              <p v-if="line.picks.length">
                {{ picked(line) }}
              </p>
              <p
                v-if="line.notes"
                class="written-lines"
              >
                {{ line.notes }}
              </p>
              <p>{{ money(lineAmount(line)) }}</p>
            </ion-label>
            <QuantityStepper
              :quantity="line.quantity"
              :unit="line.unit"
              :decimals="line.unit !== PORTION_UNIT"
              :max="line.unit === PORTION_UNIT ? MAX_QUANTITY : MAX_MEASURE"
              :decrease-label="line.quantity <= 1 ? t('online_order.order.remove', { name: line.name }) : undefined"
              :testid="`oo-order-qty-${line.key}`"
              @change="$emit('quantity', line.key, Number($event))"
            />
          </ion-item>
          <InlineFeedback
            v-if="fieldErrors[lineField(line.key)]"
            answers
            tone="danger"
            role="alert"
            class="refused"
            :data-testid="`oo-order-refused-${line.key}`"
          >
            {{ fieldErrors[lineField(line.key)] }}
          </InlineFeedback>
        </div>
        <ion-item
          v-if="zone"
          data-testid="oo-order-delivery"
        >
          <ion-label>{{ charge }}</ion-label>
        </ion-item>
        <ion-item
          lines="none"
          data-testid="oo-order-total"
        >
          <ion-label>
            <strong>{{ t('online_order.order.total') }}</strong>
          </ion-label>
          <ion-note slot="end">
            <strong>{{ total }}</strong>
          </ion-note>
        </ion-item>
      </ion-list>
      <AheadFields
        v-if="ahead && lines.length"
        :model-value="ahead"
        :ways="ways ?? []"
        :field-errors="fieldErrors"
        @update:model-value="$emit('update:ahead', $event)"
      />
      <!-- Right above «Send order», which it holds back: on a phone the customer is down here typing the postal code. -->
      <InlineFeedback
        v-if="zone && belowMinimum"
        class="ion-margin-top"
        tone="warning"
        data-testid="oo-order-minimum"
      >
        {{ t('online_order.delivery.minimum', { amount: money(zone.min_order) }) }}
      </InlineFeedback>
    </template>
  </FormModal>
</template>

<style scoped>
.refused {
  scroll-margin-top: 8rem; /* it comes into view with the dish it speaks of, which is above it */
}
</style>
