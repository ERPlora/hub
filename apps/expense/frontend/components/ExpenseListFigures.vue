<script setup lang="ts">
// The strip of figures over the Expenses list (EXPENSE-F10): the library's StatStrip with what the list's confirmed
// expenses add up to, what is still to pay and what is overdue, for the list's search, filters and period but its
// status, which is what a figure picks.
import { StatStrip, type StatStripFigure } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { ExpenseFiltersIn, ExpenseListIn } from '../../../../frontend/generated/operation-types/expense';
import { readFailed } from '../../../../base/frontend/lib/live-read';

type Key = 'spent' | 'unpaid' | 'overdue';

const props = defineProps<{
  /** The list's search and filters, its status included. */
  params: ExpenseFiltersIn & { status?: NonNullable<ExpenseListIn['status']> };
}>();
const emit = defineEmits<{ pick: [status: NonNullable<ExpenseListIn['status']> | undefined] }>();

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();

const asked = computed(() => {
  const rest = { ...props.params };
  delete rest.status;
  return rest;
});
const live = useLive('expense.expense.totals', asked);
const failed = computed(() => readFailed(live.status.value, live.error.value, live.data.value !== undefined));
const totals = computed(() => (failed.value ? undefined : live.data.value));
// Without the business's totals the amounts come empty: the list stays, with no figures that would read as nothing.
const hidden = computed(() => totals.value?.spent_amount === null);

/** The status each figure shows in the list. */
const STATUS: Record<Key, NonNullable<ExpenseListIn['status']>> = { spent: 'confirmed', unpaid: 'unpaid', overdue: 'overdue' };
const LOOK: Record<Key, Pick<StatStripFigure, 'icon' | 'tone'>> = {
  spent: { icon: 'ion:wallet-outline', tone: 2 },
  unpaid: { icon: 'ion:time-outline', tone: 5 },
  overdue: { icon: 'ion:alert-circle-outline', tone: 3 },
};

const figures = computed<StatStripFigure[]>(() =>
  (Object.keys(LOOK) as Key[]).map((key) => {
    const answer = totals.value;
    const amount = answer?.[`${key}_amount`];
    return {
      key,
      label: t(`expense.list.figures.${key}`),
      value: answer && amount !== null && amount !== undefined ? formatMoney(amount, locale.value, money.value) : null,
      note: answer ? t('expense.list.figures.count', { n: answer[`${key}_count`] }) : undefined,
      ...LOOK[key],
    };
  }),
);

const picked = computed<Key | null>(() => (Object.keys(STATUS) as Key[]).find((key) => STATUS[key] === props.params.status) ?? null);

function pick(key: string | null): void {
  emit('pick', key ? STATUS[key as Key] : undefined);
}
</script>

<template>
  <StatStrip
    v-if="!hidden"
    :label="t('expense.list.figures.label')"
    :figures="figures"
    :picked="picked"
    :loading="!failed && totals === undefined"
    :error="failed"
    testid="expense-list-figures"
    @pick="pick"
    @retry="live.refresh()"
  />
</template>
