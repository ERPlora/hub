<script setup lang="ts">
// The strip of figures over the Invoices list (INVOICE-F16): what its documents add up to, what is still to be collected
// and what is overdue, for the list's search and filters but its status, which is what a figure picks: «Invoiced» shows
// every status, «Still to collect» the issued ones and «Overdue» the overdue ones. The figure the list shows is pressed.
import { StatCard, type StatCardTone } from '@erplora/ui/components';
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { useInvoiceTotals } from '../composables/useRevenue';
import { formatMoney, useBusinessMoney } from '../lib/format';
import type { InvoiceFiltersIn } from '../operations/invoices';

type Picked = 'issued' | 'overdue' | undefined;

const props = defineProps<{
  /** The list's search and filters, its status included. */
  params: InvoiceFiltersIn;
}>();
const emit = defineEmits<{ pick: [status: Picked] }>();

const t = useT();
const locale = useLocale();
const money = useBusinessMoney();

const asked = computed(() => {
  const rest = { ...props.params };
  delete rest.status;
  return rest;
});
const { data, loading, failed, retry } = useInvoiceTotals(() => asked.value);

interface Figure {
  key: 'invoiced' | 'pending' | 'overdue';
  status: Picked;
  icon: string;
  tone: StatCardTone;
}

const FIGURES: readonly Figure[] = [
  { key: 'invoiced', status: undefined, icon: 'ion:receipt-outline', tone: 4 },
  { key: 'pending', status: 'issued', icon: 'ion:time-outline', tone: 5 },
  { key: 'overdue', status: 'overdue', icon: 'ion:alert-circle-outline', tone: 3 },
];

const cards = computed(() =>
  FIGURES.map((figure) => {
    const totals = data.value;
    const count = totals?.[`${figure.key}_count`];
    return {
      ...figure,
      value: totals ? formatMoney(totals[`${figure.key}_amount`], locale.value, money.value) : null,
      note: count === undefined ? undefined : t('invoice.list.figures.count', { n: count }),
      pressed: figure.status === (props.params.status || undefined),
    };
  }),
);

function press(figure: Figure & { pressed: boolean }): void {
  emit('pick', figure.pressed ? undefined : figure.status);
}
</script>

<template>
  <div
    class="ep-stat-grid ep-stat-grid--strip"
    role="group"
    :aria-label="t('invoice.list.figures.label')"
    data-testid="invoice-list-figures"
  >
    <StatCard
      v-for="card in cards"
      :key="card.key"
      :label="t(`invoice.list.figures.${card.key}`)"
      :value="card.value"
      :note="card.note"
      :icon="card.icon"
      :tone="card.tone"
      :pressed="card.pressed"
      :loading="loading"
      :error="failed"
      :testid="`invoice-figure-${card.key}`"
      @press="press(card)"
      @retry="retry"
    />
  </div>
</template>
