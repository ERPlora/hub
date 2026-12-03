<script setup lang="ts">
// The lines of an invoice's A4 paper (INVOICE-F18), as the server's paper prints them: each item with its unit price
// WITHOUT VAT, its discount apart when a line has one (RD 1619/2012 art. 6.1.f), its rate and its base as the amount; a
// section across the sheet, its group closed by its «Subtotal» under «Amount»; a note across it, without figures.
import { computed } from 'vue';

import { formatMoney, formatPercent, formatQuantity, formatUnitPrice, type Money } from '../lib/format';
import { lineRows } from '../lib/rows';
import type { InvoiceLineOut } from '../operations/invoices';
import { useLocale } from '../composables/useT';

const props = defineProps<{
  lines: readonly InvoiceLineOut[];
  money: Money;
}>();

const locale = useLocale();
const amount = (cents: number) => formatMoney(cents, locale.value, props.money);

const discounted = computed(() => props.lines.some((line) => line.discount_amount));
const columns = computed(() => (discounted.value ? 6 : 5));

const rows = computed(() =>
  lineRows(props.lines).map((row) => {
    if (row.kind === 'subtotal') return { kind: row.kind, key: row.key, amount: amount(row.amount) };
    if (row.kind !== 'item') return row;
    const { line } = row;
    return {
      kind: row.kind,
      key: row.key,
      description: line.description,
      quantity: formatQuantity(line.quantity, locale.value),
      price: formatUnitPrice(line.unit_price, locale.value, props.money),
      discount: line.discount_amount ? amount(line.discount_amount) : '',
      rate: formatPercent(line.tax_rate, locale.value),
      amount: amount(line.base_amount),
    };
  }),
);
</script>

<template>
  <table class="invoice-paper__lines">
    <thead>
      <tr>
        <th class="invoice-paper__desc">
          {{ $t('invoice.paper.description') }}
        </th>
        <th class="invoice-paper__num">
          {{ $t('invoice.paper.qty') }}
        </th>
        <th class="invoice-paper__num">
          {{ $t('invoice.paper.price') }}
        </th>
        <th
          v-if="discounted"
          class="invoice-paper__num"
        >
          {{ $t('invoice.paper.discount') }}
        </th>
        <th class="invoice-paper__num">
          {{ $t('invoice.paper.tax') }}
        </th>
        <th class="invoice-paper__num">
          {{ $t('invoice.paper.amount') }}
        </th>
      </tr>
    </thead>
    <tbody>
      <template
        v-for="row in rows"
        :key="row.key"
      >
        <tr
          v-if="row.kind === 'item'"
          data-testid="invoice-paper-line"
        >
          <td class="invoice-paper__desc">
            {{ row.description }}
          </td>
          <td class="invoice-paper__num">
            {{ row.quantity }}
          </td>
          <td class="invoice-paper__num">
            {{ row.price }}
          </td>
          <td
            v-if="discounted"
            class="invoice-paper__num"
          >
            {{ row.discount }}
          </td>
          <td class="invoice-paper__num">
            {{ row.rate }}
          </td>
          <td class="invoice-paper__num">
            {{ row.amount }}
          </td>
        </tr>
        <tr
          v-else-if="row.kind === 'subtotal'"
          class="invoice-paper__subtotal"
          data-testid="invoice-paper-line-subtotal"
        >
          <td
            :colspan="columns - 1"
            class="invoice-paper__num"
          >
            {{ $t('invoice.detail.lines.subtotal') }}
          </td>
          <td class="invoice-paper__num">
            {{ row.amount }}
          </td>
        </tr>
        <tr
          v-else
          :class="`invoice-paper__${row.kind}`"
          :data-testid="`invoice-paper-line-${row.kind}`"
        >
          <td :colspan="columns">
            {{ row.text }}
          </td>
        </tr>
      </template>
      <tr v-if="!rows.length">
        <td
          :colspan="columns"
          class="invoice-paper__empty"
        >
          {{ $t('invoice.paper.noLines') }}
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.invoice-paper__lines {
  width: 100%;
  border-collapse: collapse;
  margin-top: 2mm;
}
.invoice-paper__lines thead th {
  font-size: 9px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #6b6b6b;
  text-align: left;
  padding: 2mm;
  border-bottom: 1.5px solid #1c1b18;
}
.invoice-paper__lines tbody td {
  padding: 2mm;
  border-bottom: 1px solid #d9d6cf;
  vertical-align: top;
}
.invoice-paper__lines th.invoice-paper__num,
.invoice-paper__num {
  text-align: right;
  white-space: nowrap;
}
.invoice-paper__desc {
  width: 42%;
}
.invoice-paper__section td,
.invoice-paper__subtotal td {
  font-weight: 700;
}
.invoice-paper__note td {
  font-style: italic;
}
.invoice-paper__empty {
  text-align: center;
  color: #6b6b6b;
  padding: 6mm;
}
@media print {
  .invoice-paper__lines thead {
    display: table-header-group;
  }
  .invoice-paper__lines tbody tr {
    break-inside: avoid;
  }
}
</style>
