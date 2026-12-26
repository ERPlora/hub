<script setup lang="ts">
// The totals under the sheet's table, as the paper prints them: the tax base, the tax of each rate on its base, with its
// equivalence surcharge, and the total and, on an invoice that withholds, what is withheld and what is paid. The figures
// are the sheet's own while it is written.
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { formatMoney, type Money } from '../lib/format';
import { taxRows } from '../lib/invoice';
import type { RateFigures } from '../lib/sheetFigures';
import './quote-sheet.css';

/** What an invoice withholds, with its rate in its label, and what is paid once it is taken from the total. */
export interface Withheld {
  label: string;
  amount: number;
  payable: number;
}

const props = defineProps<{
  totals: { base: number; tax: number; total: number; rates: readonly RateFigures[] };
  money?: Money;
  /** The tax its rates are declared with (`vat`, `igic`, `ipsi`). */
  tax?: string;
  withheld?: Withheld | null;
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
      surcharge_rate: entry.surchargeRate ?? '0',
      base: entry.base,
      quota: entry.tax,
      surcharge_quota: entry.surcharge ?? 0,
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
      <template v-if="withheld">
        <tr data-testid="sheet-totals-withholding">
          <td>{{ withheld.label }}</td>
          <td class="sheet-totals__n">
            {{ amount(withheld.amount) }}
          </td>
        </tr>
        <tr
          class="sheet-totals__total"
          data-testid="sheet-totals-payable"
        >
          <td>{{ $t('invoice.withholding.payable') }}</td>
          <td class="sheet-totals__n">
            {{ amount(withheld.payable) }}
          </td>
        </tr>
      </template>
    </tbody>
  </table>
</template>
