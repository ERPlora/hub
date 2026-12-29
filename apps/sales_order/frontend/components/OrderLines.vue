<script setup lang="ts">
// The lines of the order on screen (SALES_ORDER-F04): each with its price (sold by weight, its kilos and its price per
// kilo), its discount (with the Price lists rule it comes from), its amount («≈» until weighed), its boxes with − and +,
// the tag that opens its «Discount (%)» and the bin. Empty, the field leaves the line its rule's discount, named under
// it. A refused discount stays open, as typed and with its reason, until it is put right or its line goes.
import { decimalFieldText, DecimalInput, formatMoney, formatQuantity, QuantityStepper } from '@erplora/ui/components';
import { vNativeAria } from '@erplora/ui/shell';
import { IonButton, IonIcon, IonItem, IonList } from '@ionic/vue';
import { type ComponentPublicInstance, ref } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { perUnitPrice, useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { DraftItem, OrderDraft } from '../composables/useOrderDraft';
import { discountNote } from '../lib/discount';
import { about } from '../lib/estimated';
import { lineAmount, lineKilos } from '../lib/totals';

const props = defineProps<{ draft: OrderDraft }>();

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const open = ref<string | null>(null);
const typed = ref<Record<string, string>>({});
const fields = new Map<string, HTMLElement & { setFocus?: () => Promise<void> }>();

const refused = (item: DraftItem) => item.productId in props.draft.refusedDiscounts.value;
const shown = (item: DraftItem) => open.value === item.productId || refused(item);
const fieldText = (item: DraftItem) => props.draft.refusedDiscounts.value[item.productId] ?? typed.value[item.productId] ?? '';

const price = (cents: number) => formatMoney(cents, locale.value, money.value);
/** The rule whose discount the line has while none is typed in it, named under the field. */
const ruleName = (item: DraftItem) => (!item.typed && item.offer ? t('sales_order.panel.rule', { rule: item.offer.rule }) : undefined);
const estimated = (item: DraftItem) => item.weighed && item.kilos === null;

function meta(item: DraftItem): string {
  if (!item.weighed) return perUnitPrice(price(item.price), { price_quantity: item.priceQuantity, pricing_unit: item.unit }, locale.value);
  const kilos = about(`${formatQuantity(lineKilos(item), locale.value)} kg`, estimated(item));
  return `${kilos} · ${price(item.price)}/kg`;
}

function toggle(item: DraftItem): void {
  open.value = open.value === item.productId ? null : item.productId;
  typed.value = { ...typed.value, [item.productId]: item.typed ? decimalFieldText(item.discount, locale.value) : '' };
}

function discount(item: DraftItem, text: string): void {
  typed.value = { ...typed.value, [item.productId]: text };
  props.draft.setDiscount(item.productId, text);
}

function keepField(productId: string, field: Element | ComponentPublicInstance | null): void {
  if (field && '$el' in field) fields.set(productId, field.$el);
  else fields.delete(productId);
}

/** Takes the person to a line's refused discount, with the keyboard on it. */
function reveal(productId: string): void {
  const field = fields.get(productId);
  field?.scrollIntoView({ block: 'nearest' });
  void field?.setFocus?.();
}

defineExpose({ reveal });

/** The stepper hands over whole boxes only: what is not one it puts back on screen. */
function boxes(item: DraftItem, text: string): void {
  props.draft.setLineBoxes(item.productId, Number(text));
}
</script>

<template>
  <ion-list
    lines="full"
    class="order-lines"
  >
    <ion-item
      v-for="item in draft.items.value"
      :key="item.productId"
      :data-testid="`sales-order-line-${item.productId}`"
      class="order-lines__item"
    >
      <div class="order-lines__line">
        <div class="order-lines__head">
          <div class="order-lines__text">
            <span class="order-lines__name">{{ item.name }}</span>
            <span class="order-lines__meta">{{ meta(item) }}<template v-if="discountNote(item, locale)"> · {{ discountNote(item, locale) }}</template></span>
          </div>
          <strong class="order-lines__amount">{{ about(price(lineAmount(item)), estimated(item)) }}</strong>
        </div>
        <div class="order-lines__controls">
          <QuantityStepper
            :quantity="item.boxes"
            :min="1"
            :max="9999"
            :testid="`sales-order-line-${item.productId}-quantity`"
            :label="$t('sales_order.products.quantity', { name: item.name })"
            :decrease-label="$t('sales_order.products.less', { name: item.name })"
            :increase-label="$t('sales_order.products.more', { name: item.name })"
            @change="boxes(item, $event)"
          />
          <span class="order-lines__grow" />
          <ion-button
            v-native-aria="{ 'aria-expanded': String(shown(item)) }"
            :data-testid="`sales-order-line-${item.productId}-discount`"
            fill="clear"
            :aria-label="t('sales_order.panel.discount', { name: item.name })"
            :title="t('sales_order.panel.discount', { name: item.name })"
            @click="toggle(item)"
          >
            <ion-icon
              slot="icon-only"
              :name="item.discount === '0' ? 'pricetag-outline' : 'pricetag'"
              aria-hidden="true"
            />
          </ion-button>
          <ion-button
            :data-testid="`sales-order-line-${item.productId}-remove`"
            fill="clear"
            color="medium"
            :aria-label="t('sales_order.panel.remove', { name: item.name })"
            :title="t('sales_order.panel.remove', { name: item.name })"
            @click="draft.setLineBoxes(item.productId, 0)"
          >
            <ion-icon
              slot="icon-only"
              name="trash-outline"
              aria-hidden="true"
            />
          </ion-button>
        </div>
        <DecimalInput
          v-if="shown(item)"
          :ref="(field) => keepField(item.productId, field)"
          :model-value="fieldText(item)"
          :testid="`sales-order-line-${item.productId}-discount-field`"
          :label="$t('sales_order.panel.discountField')"
          :helper-text="ruleName(item)"
          :error-text="refused(item) ? $t('sales_order.panel.discountInvalid') : undefined"
          @update:model-value="discount(item, $event)"
        />
      </div>
    </ion-item>
  </ion-list>
</template>

<style scoped>
.order-lines {
  padding: 0;
  background: transparent;
}

.order-lines__item {
  --padding-start: 0;
  --inner-padding-end: 0;
}

.order-lines__line {
  display: grid;
  gap: 6px;
  width: 100%;
  padding-block: 10px;
}

.order-lines__head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.order-lines__text {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.order-lines__name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.order-lines__meta {
  font-size: 0.8125rem;
  color: var(--ep-text-muted, #5f6b7a);
  font-variant-numeric: tabular-nums;
}

.order-lines__amount {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.order-lines__controls {
  display: flex;
  align-items: center;
  gap: 4px;
}

.order-lines__grow {
  flex: 1;
}

/* A discount being typed comes into view with room for its reason under it (part of the field once it is said). */
.order-lines .order-lines__line > ion-input {
  scroll-margin-bottom: 2.75rem;
}

.order-lines .order-lines__line > ion-input.ion-invalid {
  scroll-margin-bottom: 0;
}

/* Under the keyboard of a phone or a tablet (the nearest box with a height: the order or its window, in OrderPanel, or the
   page) the field typed in comes into view with its line's name over it: the discount goes before the boxes, or the name,
   both and the reason would not fit. */
@container (max-height: 24.5rem) {
  .order-lines__controls {
    order: 1;
  }

  .order-lines__controls :deep(input) {
    scroll-margin-top: 6.25rem;
  }

  .order-lines .order-lines__line > ion-input {
    scroll-margin-top: 4.75rem;
  }
}
</style>
