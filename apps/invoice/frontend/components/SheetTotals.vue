<script setup lang="ts">
// The totals under the sheet's table, as the paper prints them: the tax base, the tax of each rate on its base and the
// total. The figures are the sheet's own while it is written.
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { formatMoney, type Money } from '../lib/format';
import { taxRows } from '../lib/invoice';
import type { RateFigures } from '../lib/sheetFigures';

const props = defineProps<{
  totals: { base: number; tax: number; total: number; rates: readonly RateFigures[] };
  money?: Money;
  /** The tax its rates are declared with (`vat`, `igic`, `ipsi`). */
  tax?: string;
}>();

const t = useT();
const locale = useLocale();
const amount = (cents: number) => formatMoney(cents, locale.value, props.money);
const rows = computed(() =>
  taxRows(
    props.totals.rates.map((entry) => ({
      tax: props.tax ?? 'vat',
      regime: '',
      qualification: 'subject' as const,
      exempt_reason: '',
      rate: entry.rate,
      surcharge_rate: '0',
      base: entry.base,
      quota: entry.tax,
      surcharge_quota: 0,
    })),
    t,
    locale.value,
  ),
);
</script>

<template>
  <table
    class="sheet-totals"
    data-testid="sheet-totals"
  >
    <tbody>
      <tr data-testid="sheet-totals-base">
        <td>{{ $t('invoice.sheet.totals.base') }}</td>
        <td class="sheet-totals__n">
          {{ amount(totals.base) }}
        </td>
      </tr>
      <tr
        v-for="(row, index) in rows"
        :key="index"
        data-testid="sheet-totals-rate"
      >
        <td>{{ row.label }} <span class="sheet-totals__muted">({{ amount(row.base) }})</span></td>
        <td class="sheet-totals__n">
          {{ amount(row.amount) }}
        </td>
      </tr>
      <tr
        class="sheet-totals__total"
        data-testid="sheet-totals-total"
      >
        <td>{{ $t('invoice.sheet.totals.total') }}</td>
        <td class="sheet-totals__n">
          {{ amount(totals.total) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.sheet-totals {
  width: min(52%, 320px);
  margin: 8px 0 0 auto;
  border-collapse: collapse;
  font-size: 13px;
}
.sheet-totals td {
  padding: 3px 8px;
}
.sheet-totals__n {
  text-align: right;
  white-space: nowrap;
}
.sheet-totals__muted {
  color: var(--sheet-ink-2);
}
.sheet-totals__total td {
  padding-top: 7px;
  border-top: 2px solid var(--sheet-accent);
  font-size: 16px;
  font-weight: 750;
}
@container sheet (max-width: 560px) {
  .sheet-totals {
    width: 100%;
  }
}
</style>
