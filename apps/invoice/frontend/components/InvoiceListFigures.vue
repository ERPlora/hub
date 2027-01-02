<script setup lang="ts">
// The strip of figures over the Invoices list (INVOICE-F16): the library's StatStrip with what the list's documents add
// up to, what is still to be collected and what is overdue, for the list's search and filters but its status, which is
// what a figure picks: «Invoiced» shows every status, «Still to collect» the pending ones and «Overdue» the overdue ones.
import { StatStrip, type StatStripFigure } from '@erplora/ui/components';
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { useInvoiceTotals } from '../composables/useRevenue';
import { formatMoney, useBusinessMoney } from '../lib/format';
import type { InvoiceFiltersIn } from '../../../../frontend/generated/operation-types/invoice';

type Picked = 'pending' | 'overdue' | undefined;
type Key = 'invoiced' | 'pending' | 'overdue';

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

/** The status each figure shows in the list; «Invoiced», every status. */
const STATUS: Record<Key, Picked> = { invoiced: undefined, pending: 'pending', overdue: 'overdue' };
const LOOK: Record<Key, Pick<StatStripFigure, 'icon' | 'tone'>> = {
  invoiced: { icon: 'ion:receipt-outline', tone: 4 },
  pending: { icon: 'ion:time-outline', tone: 5 },
  overdue: { icon: 'ion:alert-circle-outline', tone: 3 },
};

const figures = computed<StatStripFigure[]>(() =>
  (Object.keys(LOOK) as Key[]).map((key) => {
    const totals = data.value;
    return {
      key,
      label: t(`invoice.list.figures.${key}`),
      value: totals ? formatMoney(totals[`${key}_amount`], locale.value, money.value) : null,
      note: totals ? t('invoice.list.figures.count', { n: totals[`${key}_count`] }) : undefined,
      ...LOOK[key],
    };
  }),
);

const picked = computed<Key | null>(() => {
  const shown = props.params.status || undefined;
  return (Object.keys(STATUS) as Key[]).find((key) => STATUS[key] === shown) ?? null;
});

function pick(key: string | null): void {
  emit('pick', key ? STATUS[key as Key] : undefined);
}
</script>

<template>
  <StatStrip
    :label="t('invoice.list.figures.label')"
    :figures="figures"
    :picked="picked"
    :loading="loading"
    :error="failed"
    testid="invoice-list-figures"
    @pick="pick"
    @retry="retry"
  />
</template>
