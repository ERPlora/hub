<script setup lang="ts">
// The products a customer can order (SALES_ORDER-F02): each with its price for them without VAT (per box, or what it is
// for when that is more, «3,50 € / 100 ud»; a product sold by weight, the approximate kilos of its box and its price per
// kilo; once in the order, the price for its boxes),
// the boxes of last time, its stock when it is at its minimum or out, and the boxes with − and + (or typed) with the
// amount of the line, «≈» while it is estimated, and its discount with the Price lists rule it comes from. One whose tax
// category has no rule here yet says so, with the rule it misses, and has no price nor boxes.
import { formatMoney, formatQuantity, InlineFeedback, QuantityStepper, StatusPill } from '@erplora/ui/components';
import { IonItem, IonList } from '@ionic/vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { perUnitPrice, useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { OrderDraft } from '../composables/useOrderDraft';
import { discountNote } from '../lib/discount';
import { about } from '../lib/estimated';
import { lineAmount } from '../lib/totals';
import type { ProductRow } from '../../../../frontend/generated/operation-types/sales_order';
import { isPriced, type PricedRow } from '../lib/pricedRow';

const props = defineProps<{ rows: ProductRow[]; draft: OrderDraft }>();

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();

const price = (cents: number) => formatMoney(cents, locale.value, money.value);
const kilos = (value: string) => formatQuantity(value, locale.value);

const lineOf = (row: ProductRow) => props.draft.items.value.find((each) => each.productId === row.product_id);

function meta(row: PricedRow): string {
  const item = lineOf(row);
  const each = price(item?.price ?? row.price);
  const per = { price_quantity: item?.priceQuantity ?? row.price_quantity, pricing_unit: row.unit };
  const priced = row.weighed ? t('sales_order.products.perKilo', { kilos: kilos(row.box_weight ?? '1'), price: each }) : perUnitPrice(each, per, locale.value);
  const discount = item ? discountNote(item, locale.value) : '';
  return discount ? `${priced} · ${discount}` : priced;
}

function stockLeft(row: ProductRow): string {
  return t('sales_order.products.left', { stock: row.weighed ? `${kilos(row.stock)} kg` : kilos(row.stock) });
}

/** The line's amount without VAT, «≈» until a line sold by weight is weighed; empty without boxes. */
function amount(row: ProductRow): string {
  const item = lineOf(row);
  if (!item) return '';
  return about(price(lineAmount(item)), item.weighed && item.kilos === null);
}

/** The stepper hands over whole boxes only: what is not one it puts back on screen. */
function change(row: PricedRow, typed: string): void {
  props.draft.setBoxes(row, Number(typed));
}
</script>

<template>
  <ion-list
    lines="full"
    class="product-rows"
  >
    <ion-item
      v-for="row in rows"
      :key="row.product_id"
      :data-testid="`sales-order-product-${row.product_id}`"
      class="product-rows__item"
      :class="{ 'product-rows__item--in': draft.boxesOf(row.product_id) > 0 }"
    >
      <div class="product-rows__row">
        <div class="product-rows__text">
          <span class="product-rows__name">{{ row.name }}</span>
          <span class="product-rows__meta">
            <span
              v-if="isPriced(row)"
              class="product-rows__price"
            >{{ meta(row) }}</span>
            <span
              v-if="row.last_boxes"
              class="product-rows__flag"
            >{{ $t('sales_order.products.lastTime', { boxes: row.last_boxes }) }}</span>
            <StatusPill
              v-if="row.out_of_stock"
              size="sm"
              tone="danger"
              :label="$t('sales_order.products.outOfStock')"
            />
            <StatusPill
              v-else-if="row.low_stock"
              size="sm"
              tone="warning"
              :label="stockLeft(row)"
            />
          </span>
          <InlineFeedback
            v-if="!isPriced(row)"
            tone="warning"
            :data-testid="`sales-order-product-${row.product_id}-no-rule`"
          >
            {{ row.no_tax_rule }}
          </InlineFeedback>
        </div>
        <div
          v-if="isPriced(row)"
          class="product-rows__end"
        >
          <QuantityStepper
            :quantity="draft.boxesOf(row.product_id)"
            :max="9999"
            :testid="`sales-order-product-${row.product_id}-quantity`"
            :label="$t('sales_order.products.quantity', { name: row.name })"
            :decrease-label="$t('sales_order.products.less', { name: row.name })"
            :increase-label="$t('sales_order.products.more', { name: row.name })"
            @change="change(row, $event)"
          />
          <span
            v-if="draft.boxesOf(row.product_id) > 0"
            :data-testid="`sales-order-product-${row.product_id}-amount`"
            class="product-rows__amount"
          >{{ amount(row) }}</span>
        </div>
      </div>
    </ion-item>
  </ion-list>
</template>

<style scoped>
.product-rows {
  padding: 0;
  background: transparent;
}

.product-rows__item {
  --padding-start: 12px;
  --inner-padding-end: 12px;
}

.product-rows__item--in {
  --background: var(--ep-primary-tint);
}

.product-rows__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  width: 100%;
  padding-block: 10px;
}

.product-rows__text {
  display: grid;
  gap: 4px;
  min-width: 0;
  flex: 1 1 14rem;
}

.product-rows__name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.product-rows__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  font-size: 0.8125rem;
  color: var(--ep-text-muted, #5f6b7a);
}

.product-rows__price {
  color: var(--ion-text-color, #1d2025);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.product-rows__end {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-inline-start: auto;
}

.product-rows__amount {
  min-width: 5.5rem;
  text-align: end;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
