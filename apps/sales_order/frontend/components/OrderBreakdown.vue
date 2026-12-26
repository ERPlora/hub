<script setup lang="ts">
// What an order adds up to (SALES_ORDER-F04): the base of each VAT rate, the total without VAT, the VAT of each rate
// with its equivalence surcharge in a row of its own, and the total, with «≈» on what depends on a line sold by weight
// still to weigh and, then, how many there are.
import { formatMoney } from '@erplora/ui/components';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { about } from '../lib/estimated';
import type { RateFigures, Totals } from '../lib/totals';

const props = defineProps<{ figures: Totals }>();

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();

const amount = (cents: number, estimated: boolean) => about(formatMoney(cents, locale.value, money.value), estimated);
const percent = (rate: string) => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }).format(Number(rate));

interface Row {
  key: string;
  label: string;
  value: string;
  strong?: boolean;
  total?: boolean;
}

const surcharged = (rate: RateFigures) => Number(rate.surchargeRate) > 0;
const keyOf = (rate: RateFigures) => `${rate.rate}+${rate.surchargeRate}`;

function baseRow(rate: RateFigures): Row {
  const label = surcharged(rate)
    ? t('sales_order.breakdown.baseWithSurcharge', { rate: percent(rate.rate), surcharge: percent(rate.surchargeRate) })
    : t('sales_order.breakdown.base', { rate: percent(rate.rate) });
  return { key: `base-${keyOf(rate)}`, label, value: amount(rate.base, rate.estimated) };
}

function taxRows(rate: RateFigures): Row[] {
  const vat = { key: `vat-${keyOf(rate)}`, label: t('sales_order.breakdown.vat', { rate: percent(rate.rate) }), value: amount(rate.tax, rate.estimated) };
  if (!surcharged(rate)) return [vat];
  const label = t('sales_order.breakdown.surcharge', { rate: percent(rate.surchargeRate) });
  return [vat, { key: `surcharge-${keyOf(rate)}`, label, value: amount(rate.surcharge, rate.estimated) }];
}

const rows = computed((): Row[] => {
  const { rates, base, total, estimated } = props.figures;
  return [
    ...rates.map(baseRow),
    { key: 'subtotal', label: t('sales_order.breakdown.subtotal'), value: amount(base, estimated), strong: true },
    ...rates.flatMap(taxRows),
    { key: 'total', label: t('sales_order.breakdown.total'), value: amount(total, estimated), total: true },
  ];
});
</script>

<template>
  <div class="order-breakdown">
    <dl class="order-breakdown__rows">
      <div
        v-for="row in rows"
        :key="row.key"
        data-testid="sales-order-breakdown-row"
        class="order-breakdown__row"
        :class="{ 'order-breakdown__row--strong': row.strong, 'order-breakdown__row--total': row.total }"
      >
        <dt>{{ row.label }}</dt>
        <dd>{{ row.value }}</dd>
      </div>
    </dl>
    <p
      v-if="figures.estimated"
      data-testid="sales-order-breakdown-estimate"
      class="order-breakdown__estimate"
    >
      {{ $t('sales_order.breakdown.estimate', figures.toWeigh) }}
    </p>
  </div>
</template>

<style scoped>
.order-breakdown__rows {
  display: grid;
  gap: 2px;
  margin: 0;
}

.order-breakdown__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.875rem;
  color: var(--ep-text-muted, #5f6b7a);
}

.order-breakdown__row dt,
.order-breakdown__row dd {
  margin: 0;
}

.order-breakdown__row dd {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.order-breakdown__row--strong {
  color: var(--ion-text-color, #1d2025);
  font-weight: 600;
}

.order-breakdown__row--total {
  margin-block-start: 6px;
  padding-block-start: 6px;
  border-block-start: 1px solid var(--ep-border, #d9dde3);
  color: var(--ion-text-color, #1d2025);
  font-size: 1.125rem;
  font-weight: 700;
}

.order-breakdown__estimate {
  margin: 6px 0 0;
  text-align: end;
  font-size: 0.8125rem;
  color: var(--ep-text-muted, #5f6b7a);
}
</style>
