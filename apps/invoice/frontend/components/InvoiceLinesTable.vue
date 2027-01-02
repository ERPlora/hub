<script setup lang="ts">
// The lines of an invoice on its public page (INVOICE-F04; the old detail's table): «#» (the items' count), «Description»,
// «Qty», «Price» (WITHOUT the tax, RD 1619/2012 art. 6.1.f), «Disc.» when a line has one, the rate (and the equivalence
// surcharge next to it) named by the tax the invoice declares («VAT %», «IGIC %», «IPSI %»; «Tax %» when it mixes them),
// «Base», «Tax», «Total»; every figure the server's, written in the page's language (a rectifying line with its sign). A
// section is a title across the table whose group closes with its «Subtotal» under «Base»; a note, a text across it.
// When its box is narrower than the eight columns (a phone, a split pane), each line becomes a block whose cells name
// their column. Without lines, «No detail lines.».
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { formatMoney, formatPercent, lineQuantity, linePrice, type Money } from '../lib/format';
import { rateHeader } from '../lib/invoice';
import { lineRows } from '../lib/rows';
import type { InvoiceLineOut } from '../../../../frontend/generated/operation-types/invoice';

/** A line of an invoice, or of a quote: a quote's lines carry neither a discount nor a surcharge. */
type DocumentLine = Pick<
  InvoiceLineOut,
  'position' | 'kind' | 'description' | 'quantity' | 'unit_price' | 'tax_rate' | 'base_amount' | 'tax_amount' | 'total_amount' | 'subtotal'
> &
  Partial<Pick<InvoiceLineOut, 'unit' | 'discount_amount' | 'surcharge_rate'>>;

const props = defineProps<{
  lines: readonly DocumentLine[];
  /** The taxes of the invoice's breakdown (`vat`, `igic`, `ipsi`…): they name the rate's column. */
  taxes: readonly string[];
  /** The invoice's money: its currency (the business's when it was issued) and its decimals. */
  money: Money;
}>();

const t = useT();
const locale = useLocale();

/** «Disc.» only when a line has a discount (the price is before it, without VAT). */
const discounted = computed(() => props.lines.some((line) => line.discount_amount));

const headers = computed(() => [
  t('invoice.detail.lines.index'),
  t('invoice.detail.lines.description'),
  t('invoice.detail.lines.qty'),
  t('invoice.detail.lines.price'),
  ...(discounted.value ? [t('invoice.detail.lines.discount')] : []),
  rateHeader(props.taxes, t),
  t('invoice.detail.lines.base'),
  t('invoice.detail.lines.tax'),
  t('invoice.detail.lines.total'),
]);

/** A subtotal's label spans the columns before «Base», so its amount stands under the bases it adds. */
const baseColumn = computed(() => headers.value.length - 3);

function cellsOf(line: DocumentLine, number: number): string[] {
  const surcharge = Number(line.surcharge_rate) > 0 ? ` + ${formatPercent(line.surcharge_rate, locale.value)}` : '';
  const discount = line.discount_amount ? formatMoney(line.discount_amount, locale.value, props.money) : '';
  return [
    String(number),
    line.description,
    lineQuantity(line, locale.value),
    linePrice(line, locale.value, props.money),
    ...(discounted.value ? [discount] : []),
    `${formatPercent(line.tax_rate, locale.value)}${surcharge}`,
    formatMoney(line.base_amount, locale.value, props.money),
    formatMoney(line.tax_amount, locale.value, props.money),
    formatMoney(line.total_amount, locale.value, props.money),
  ];
}

const rows = computed(() =>
  lineRows(props.lines).map((row) => {
    if (row.kind === 'item') return { kind: row.kind, key: row.key, cells: cellsOf(row.line, row.number) };
    if (row.kind === 'subtotal') return { kind: row.kind, key: row.key, amount: formatMoney(row.amount, locale.value, props.money) };
    return row;
  }),
);
</script>

<template>
  <div class="invoice-lines">
    <table
      v-if="rows.length"
      class="invoice-lines__table"
      data-testid="invoice-detail-lines"
    >
      <thead>
        <tr>
          <th
            v-for="header in headers"
            :key="header"
          >
            {{ header }}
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
            data-testid="invoice-line-row"
          >
            <td
              v-for="(cell, index) in row.cells"
              :key="index"
              :class="{ 'invoice-lines__index': index === 0, 'invoice-lines__description': index === 1 }"
              :data-label="headers[index]"
            >
              {{ cell }}
            </td>
          </tr>
          <tr
            v-else-if="row.kind === 'subtotal'"
            class="invoice-lines__subtotal"
            data-testid="invoice-line-subtotal"
          >
            <td
              :colspan="baseColumn"
              class="invoice-lines__subtotal-label"
            >
              {{ $t('invoice.detail.lines.subtotal') }}
            </td>
            <td
              class="invoice-lines__subtotal-amount"
              :data-label="$t('invoice.detail.lines.subtotal')"
            >
              {{ row.amount }}
            </td>
            <td
              colspan="2"
              class="invoice-lines__subtotal-rest"
            />
          </tr>
          <tr
            v-else
            :class="`invoice-lines__${row.kind}`"
            :data-testid="`invoice-line-${row.kind}`"
          >
            <td
              :colspan="headers.length"
              class="invoice-lines__text"
            >
              {{ row.text }}
            </td>
          </tr>
        </template>
      </tbody>
    </table>
    <p
      v-else
      class="invoice-lines__none"
      data-testid="invoice-detail-no-lines"
    >
      {{ $t('invoice.detail.lines.none') }}
    </p>
  </div>
</template>

<style scoped>
/* The box is the container: the rule follows the room the detail really has, not the window. */
.invoice-lines {
  container-type: inline-size;
}
.invoice-lines__table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 0.5rem;
  font-size: 0.9rem;
}
.invoice-lines__table th,
.invoice-lines__table td {
  padding: 0.35rem 0.5rem;
  border-bottom: 1px solid var(--ion-border-color, #e7e2d6);
  text-align: right;
  white-space: nowrap;
}
.invoice-lines__table th:nth-child(-n + 2),
.invoice-lines__table td:nth-child(-n + 2) {
  text-align: left;
}
/* As specific as the cell rule above, so a long description wraps instead of pushing the page sideways. */
.invoice-lines__table td.invoice-lines__description {
  white-space: normal;
  overflow-wrap: anywhere;
  min-width: 0;
}
.invoice-lines__table td.invoice-lines__text {
  white-space: normal;
  overflow-wrap: anywhere;
}
.invoice-lines__section td {
  font-weight: 600;
  padding-top: 0.75rem;
}
.invoice-lines__note td {
  font-style: italic;
}
.invoice-lines__subtotal td {
  font-weight: 600;
}
.invoice-lines__table td.invoice-lines__subtotal-label,
.invoice-lines__table td.invoice-lines__subtotal-amount {
  text-align: right;
}
.invoice-lines__none {
  color: var(--ion-color-medium, #8a8577);
}
@container (max-width: 38rem) {
  .invoice-lines__table thead {
    display: none;
  }
  .invoice-lines__table,
  .invoice-lines__table tbody {
    display: block;
  }
  .invoice-lines__table tr {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: 0.5rem;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--ion-border-color, #e7e2d6);
  }
  .invoice-lines__table td {
    display: flex;
    justify-content: space-between;
    gap: 0.75rem;
    grid-column: 1 / -1;
    padding: 0.15rem 0;
    border-bottom: 0;
  }
  .invoice-lines__table td::before {
    content: attr(data-label);
    text-align: left;
    color: var(--ion-color-medium, #8a8577);
  }
  .invoice-lines__table td.invoice-lines__index {
    grid-column: 1;
    font-weight: 600;
  }
  .invoice-lines__table td.invoice-lines__description {
    grid-column: 2;
    justify-content: flex-start;
    font-weight: 600;
  }
  .invoice-lines__table td.invoice-lines__index::before,
  .invoice-lines__table td.invoice-lines__description::before,
  .invoice-lines__table td.invoice-lines__text::before {
    content: none;
  }
  .invoice-lines__table td.invoice-lines__text {
    display: block;
  }
  .invoice-lines__table td.invoice-lines__subtotal-label,
  .invoice-lines__table td.invoice-lines__subtotal-rest {
    display: none;
  }
}
</style>
