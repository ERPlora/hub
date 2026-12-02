<script setup lang="ts">
// The order a customer is about to send from their table: each line with what goes with it, its note, one less and one
// more, and its amount; the total; «Send order». The amounts are the menu's as the page shows them: the server prices
// the order again when it arrives. One less of a line of one takes it out. While the business takes no orders (outside
// its opening hours), it says so and «Send order» stays off. Ordered ahead for pickup (`pickup`), it also asks who
// orders and when they come, with the server's reason under each field.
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
import { basketTotal, type BasketLine, MAX_QUANTITY, unitPrice } from '../lib/basket';
import type { PickupIn } from '../operations';
import PickupFields from './PickupFields.vue';

const props = defineProps<{
  lines: BasketLine[];
  money: Money | undefined;
  pending?: boolean;
  error?: FormModalError | null;
  closed?: boolean;
  /** Who orders ahead for pickup and when; none for a table's order. */
  pickup?: PickupIn | null;
}>();
const open = defineModel<boolean>('open', { required: true });
defineEmits<{ quantity: [key: number, quantity: number]; send: []; 'update:pickup': [details: PickupIn] }>();

const { t, locale } = useBaseI18n();
const money = (minor: number) => formatMoney(minor, locale.value, props.money);
const total = computed(() => money(basketTotal(props.lines)));

function picked(line: BasketLine): string {
  return line.picks.map((pick) => pick.name).join(', ');
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="t('online_order.order.title')"
    :submit-label="t('online_order.order.send')"
    :submit-disabled="!lines.length || closed"
    :pending="pending"
    :error="error"
    size="md"
    testid="oo-order-sheet"
    @submit="$emit('send')"
  >
    <template #default="{ fieldErrors }">
      <InlineFeedback
        v-if="closed"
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
        <ion-item
          v-for="line in lines"
          :key="line.key"
          :data-testid="`oo-order-line-${line.key}`"
        >
          <ion-label class="ion-text-wrap">
            <h3>{{ line.name }}</h3>
            <p v-if="line.picks.length">
              {{ picked(line) }}
            </p>
            <p v-if="line.notes">
              {{ line.notes }}
            </p>
            <p>{{ money(unitPrice(line) * line.quantity) }}</p>
          </ion-label>
          <QuantityStepper
            :quantity="line.quantity"
            :max="MAX_QUANTITY"
            :decrease-label="line.quantity === 1 ? t('online_order.order.remove', { name: line.name }) : undefined"
            :testid="`oo-order-qty-${line.key}`"
            @change="$emit('quantity', line.key, Number($event))"
          />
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
      <PickupFields
        v-if="pickup && lines.length"
        :model-value="pickup"
        :field-errors="fieldErrors"
        @update:model-value="$emit('update:pickup', $event)"
      />
    </template>
  </FormModal>
</template>
