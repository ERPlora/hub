<script setup lang="ts">
// The order a customer is about to send from their table: each line with what goes with it, its note, one less and one
// more (a weight is typed in its unit), and its amount; the total; «Send order». The amounts are the menu's as the page
// shows them: the server prices the order again when it arrives. One less of a line of one takes it out. While the business takes no orders (outside
// its opening hours), it says so and «Send order» stays off. Ordered ahead (`ahead`), it also asks who orders, how and
// when, with the server's reason under each field. For delivery, the zone of the postal code adds its charge to the
// total, and «Send order» waits while the dishes do not reach the zone's minimum (the server prices both again). What is
// refused of a line is said under it. While the business's prices do not carry the VAT, or once a price changed while
// ordering, the dishes and the total are the server's (`figures`); «Send order» waits while they are worked out, and
// sends the total it shows. A quantity typed that reads two ways («1.250») stays as typed with both readings under it,
// and «Send order» sends nothing until one is written. While it closes it still shows the order it had: the page empties
// the order it has just sent as it closes the sheet.
import {
  EmptyState,
  FormModal,
  type FormModalError,
  formatMoney,
  InlineFeedback,
  type Money,
  QuantityStepper,
} from '@erplora/ui/components';
import { IonItem, IonLabel, IonList, IonNote, IonSpinner } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { dishLabel } from '../../../sale/frontend/lib/comboChoice';
import type { OrderFigures } from '../composables/useOrderQuote';
import { type AheadDetails, type Way, zoneFor } from '../lib/ahead';
import { basketTotal, type BasketLine, lineAmount, MAX_MEASURE, MAX_QUANTITY, PORTION_UNIT } from '../lib/basket';
import { lineField } from '../lib/refused-line';
import type { MenuZoneOut } from '../../../../frontend/generated/operation-types/online_order';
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
  /** The server's dishes and total, while the business's prices do not carry the VAT. */
  figures?: OrderFigures | null;
}>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{
  quantity: [key: number, quantity: number];
  /** With the total the sheet shows, which the order goes with. */
  send: [shownTotal: number | null];
  'update:ahead': [details: AheadDetails];
}>();

const { t, locale } = useBaseI18n();
const money = (minor: number) => formatMoney(minor, locale.value, props.money);
/** The order as the sheet shows it: as it is while open, and as it was while the sheet leaves. */
const shown = shallowRef({ lines: props.lines, figures: props.figures });
watch([open, () => props.lines, () => props.figures], ([isOpen, lines, figures]) => {
  if (isOpen) shown.value = { lines, figures };
});
const shownLines = computed(() => shown.value.lines);
const shownFigures = computed(() => shown.value.figures);
const dishes = computed(() => (shownFigures.value ? shownFigures.value.dishes : basketTotal(shownLines.value)));
const zone = computed(() =>
  props.ahead?.way === 'delivery' ? zoneFor(props.zones ?? [], props.ahead.postal_code) : undefined,
);
const cents = computed(() =>
  shownFigures.value ? shownFigures.value.total : basketTotal(shownLines.value) + (zone.value?.delivery_fee ?? 0),
);
const total = computed(() => (cents.value === null ? null : money(cents.value)));
const working = computed(() => cents.value === null && !shownFigures.value?.failed);
const fee = computed(() => shownFigures.value?.delivery_fee ?? zone.value?.delivery_fee ?? 0);
const charge = computed(() =>
  zone.value?.delivery_fee ? t('online_order.delivery.fee', { amount: money(fee.value) }) : t('online_order.delivery.free'),
);
/** A line's amount: its share of the server's total, or what the menu's prices make it. */
const amountOf = (line: BasketLine, index: number) => shownFigures.value?.lines?.[index] ?? lineAmount(line);
const belowMinimum = computed(() => !!zone.value && dishes.value !== null && dishes.value < zone.value.min_order);
/** Why «Send order» waits, in the foot of the sheet: it is read wherever the customer has scrolled to. */
const minimum = computed(() => (zone.value && belowMinimum.value ? t('online_order.delivery.minimum', { amount: money(zone.value.min_order) }) : ''));

/** The lines whose quantity typed reads two ways, by their key: the order would go with the one from before. */
const unsettled = new Set<number>();

function hold(key: number, holds: boolean): void {
  if (holds) unsettled.add(key);
  else unsettled.delete(key);
}

/** A press while the sheet leaves would send the order emptied after it was sent. */
function send(): void {
  if (open.value && !unsettled.size) emit('send', cents.value);
}

function picked(line: BasketLine): string {
  return line.picks.map((pick) => dishLabel({ product_name: pick.name, quantity: 1, modifiers: pick.options?.map((option) => option.name) })).join(', ');
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="t('online_order.order.title')"
    :submit-label="t('online_order.order.send')"
    :submit-disabled="!shownLines.length || closed || belowMinimum || working"
    :submit-hint="minimum"
    :pending="pending"
    :error="error"
    size="md"
    testid="oo-order-sheet"
    @submit="send"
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
        v-if="!shownLines.length"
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
          v-for="(line, index) in shownLines"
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
              <p>{{ money(amountOf(line, index)) }}</p>
            </ion-label>
            <QuantityStepper
              :quantity="line.quantity"
              :unit="line.unit"
              :decimals="line.unit !== PORTION_UNIT"
              :max="line.unit === PORTION_UNIT ? MAX_QUANTITY : MAX_MEASURE"
              :decrease-label="line.quantity <= 1 ? t('online_order.order.remove', { name: line.name }) : undefined"
              :testid="`oo-order-qty-${line.key}`"
              @change="$emit('quantity', line.key, Number($event))"
              @unsettled="hold(line.key, $event)"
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
            <strong v-if="total">{{ total }}</strong>
            <ion-spinner
              v-else-if="working"
              name="dots"
              :aria-label="t('online_order.order.totalWorking')"
              data-testid="oo-order-total-pending"
            />
            <template v-else>
              {{ t('online_order.order.totalUnknown') }}
            </template>
          </ion-note>
        </ion-item>
      </ion-list>
      <AheadFields
        v-if="ahead && shownLines.length"
        :model-value="ahead"
        :ways="ways ?? []"
        :field-errors="fieldErrors"
        @update:model-value="$emit('update:ahead', $event)"
      />
    </template>
  </FormModal>
</template>

<style scoped>
.refused {
  scroll-margin-top: 8rem; /* it comes into view with the dish it speaks of, which is above it */
}
</style>
