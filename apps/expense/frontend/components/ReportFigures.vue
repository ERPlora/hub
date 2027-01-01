<script setup lang="ts">
import { StatCard, type StatCardTone, type StatCardTrend } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { ALL_DATES, type ExpensePeriodSelection } from '../lib/expensePeriod';
import { EXPENSES_TONE, NO_DATA, REVIEW_QUEUE } from '../lib/report';
import type { BalanceOut } from '../../../../frontend/generated/operation-types/expense';
import BankChargesCard from './BankChargesCard.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ period: ExpensePeriodSelection; balance?: BalanceOut; loading: boolean; failed: boolean; restricted?: boolean }>();
const emit = defineEmits<{ retry: [] }>();

interface Card {
  testid: string;
  label: string;
  icon: string;
  tone: StatCardTone;
  value: string | null;
  note?: string;
  trend?: StatCardTrend;
  to?: RouteLocationRaw;
  /** Where its value comes from: the period's balance, or a read of its own, of any date, that loads and fails on its own. */
  source: 'balance' | 'review' | 'noData' | 'owed';
}

const LIST = '/expense/expenses';
const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const session = useSession();
const seesBank = computed(() => session.can('expense.view_bank'));
const review = useLive('expense.expense.list', REVIEW_QUEUE);
const noData = useLive('expense.expense.list', NO_DATA);
const owed = useLive('expense.balance.payable', {});
const queues = { review, noData, owed };
const amount = (value: number | null | undefined) => (value === null || value === undefined ? null : formatMoney(value, locale.value, money.value));

function resultTrend(result: number | null | undefined): StatCardTrend | undefined {
  if (result === null || result === undefined) return undefined;
  const up = result >= 0;
  return { direction: up ? 'up' : 'down', label: t(up ? 'expense.balance.positiveResult' : 'expense.balance.negativeResult') };
}

const main = computed<Card[]>(() => {
  const data = props.balance;
  const { period, date_from: from, date_to: to } = props.period;
  return [
    { testid: 'expense-balance-income', label: t('expense.balance.income'), icon: 'ion:trending-up-outline', tone: 1, value: amount(data?.income), note: t('expense.balance.withoutVat'), source: 'balance' },
    {
      testid: 'expense-balance-expenses', label: t('expense.balance.expenses'), icon: 'ion:trending-down-outline', tone: EXPENSES_TONE, value: amount(data?.expenses),
      note: t('expense.balance.withoutVat'), to: { path: LIST, query: { status: 'confirmed', period, date_from: from, date_to: to } }, source: 'balance',
    },
    { testid: 'expense-balance-result', label: t('expense.balance.result'), icon: 'ion:wallet-outline', tone: 3, value: amount(data?.result), trend: resultTrend(data?.result), source: 'balance' },
    {
      testid: 'expense-balance-payable', label: t('expense.balance.payable'), icon: 'ion:time-outline', tone: 5, value: amount(owed.data.value?.payable),
      note: owed.data.value ? t('expense.balance.payableCount', { n: owed.data.value.payable_count }) : undefined,
      to: { path: LIST, query: { status: 'unpaid', period: ALL_DATES } }, source: 'owed',
    },
  ];
});

const queueCards = computed<Card[]>(() => [
  {
    testid: 'expense-stat-review', label: t('expense.stats.review'), icon: 'ion:alert-circle-outline', tone: 1, value: count(review.data.value?.total),
    note: t('expense.period.all'), to: { path: LIST, query: { status: 'to_review', period: ALL_DATES } }, source: 'review',
  },
  {
    testid: 'expense-stat-no-data', label: t('expense.stats.noData'), icon: 'ion:warning-outline', tone: 4, value: count(noData.data.value?.total),
    note: t('expense.period.all'), to: { path: LIST, query: { no_data: 'true', period: ALL_DATES } }, source: 'noData',
  },
]);

const vatCards = computed<Card[]>(() => {
  const data = props.balance;
  const offset = !!data?.vat_to_offset;
  return [
    { testid: 'expense-balance-vat-output', label: t('expense.balance.vatOutput'), icon: 'ion:receipt-outline', tone: 4, value: amount(data?.vat_output), note: t('expense.report.vatOutputNote'), source: 'balance' },
    { testid: 'expense-balance-vat-input', label: t('expense.balance.vatInput'), icon: 'ion:receipt-outline', tone: 5, value: amount(data?.vat_input), note: t('expense.report.vatInputNote'), source: 'balance' },
    {
      testid: 'expense-balance-vat', label: t(offset ? 'expense.balance.vatOffset' : 'expense.balance.vatDue'), icon: 'ion:card-outline', tone: 6,
      value: amount(offset ? data?.vat_to_offset : data?.vat_due), note: t('expense.balance.estimatedVat'), source: 'balance',
    },
  ];
});

/** The quieter row: the queues, the bank's charges without invoice for whoever sees the bank, and the VAT. */
const second = computed<(Card | 'bank')[]>(() => [
  ...queueCards.value,
  ...(seesBank.value ? ['bank' as const] : []),
  ...(props.restricted ? [] : vatCards.value),
]);

function count(value: number | undefined): string | null {
  return value === undefined ? null : String(value);
}

function isLoading(card: Card): boolean {
  if (card.source === 'balance') return props.loading;
  const queue = queues[card.source];
  return !queue.data.value && queue.pending.value;
}

function hasFailed(card: Card): boolean {
  if (card.source === 'balance') return props.failed;
  const queue = queues[card.source];
  return readFailed(queue.status.value, queue.error.value, queue.data.value !== undefined);
}

function retry(card: Card): void {
  if (card.source === 'balance') emit('retry');
  else queues[card.source].refresh();
}
</script>

<template>
  <div
    v-if="!restricted"
    class="ep-stat-grid"
    role="group"
    :aria-label="$t('expense.report.figures')"
  >
    <StatCard
      v-for="card in main"
      :key="card.testid"
      variant="live"
      :label="card.label"
      :icon="card.icon"
      :tone="card.tone"
      :value="card.value"
      :note="card.note"
      :trend="card.trend"
      :to="card.to"
      :loading="isLoading(card)"
      :error="hasFailed(card)"
      :testid="card.testid"
      @retry="retry(card)"
    />
  </div>
  <div
    class="expense-report-figures__second"
    :class="{ 'expense-report-figures__second--alone': restricted, 'expense-report-figures__second--bank': seesBank }"
  >
    <template
      v-for="card in second"
      :key="card === 'bank' ? card : card.testid"
    >
      <BankChargesCard
        v-if="card === 'bank'"
        class="expense-report-figures__queue"
        :period="period"
      />
      <StatCard
        v-else
        :class="card.source === 'balance' ? 'expense-report-figures__vat' : 'expense-report-figures__queue'"
        :label="card.label"
        :icon="card.icon"
        :tone="card.tone"
        :value="card.value"
        :note="card.note"
        :to="card.to"
        :loading="isLoading(card)"
        :error="hasFailed(card)"
        :testid="card.testid"
        @retry="retry(card)"
      />
    </template>
  </div>
</template>

<style scoped>
/* What is left to review and the VAT: five quieter figures in one row when wide; on a tablet the two of the queue over
   the three of the VAT; on a phone, two by two. */
.expense-report-figures__second {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.875rem;
  margin-top: 0.875rem;
}
.expense-report-figures__second--bank {
  grid-template-columns: repeat(6, minmax(0, 1fr));
}
.expense-report-figures__second--alone {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 0;
}
.expense-report-figures__second--alone.expense-report-figures__second--bank {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
@media (max-width: 1099px) {
  .expense-report-figures__second:not(.expense-report-figures__second--alone) {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .expense-report-figures__second:not(.expense-report-figures__second--alone) > .expense-report-figures__queue {
    grid-column: span 3;
  }
  .expense-report-figures__second:not(.expense-report-figures__second--alone) > .expense-report-figures__vat,
  .expense-report-figures__second--bank:not(.expense-report-figures__second--alone) > .expense-report-figures__queue {
    grid-column: span 2;
  }
}
@media (max-width: 767px) {
  .expense-report-figures__second {
    gap: 0.625rem;
  }
  .expense-report-figures__second:not(.expense-report-figures__second--alone) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .expense-report-figures__second:not(.expense-report-figures__second--alone) > .expense-report-figures__queue,
  .expense-report-figures__second:not(.expense-report-figures__second--alone) > .expense-report-figures__vat {
    grid-column: span 1;
  }
  .expense-report-figures__second:not(.expense-report-figures__second--alone, .expense-report-figures__second--bank) > .expense-report-figures__vat:last-child,
  .expense-report-figures__second--alone.expense-report-figures__second--bank > :last-child {
    grid-column: 1 / -1;
  }
  .expense-report-figures__second--alone.expense-report-figures__second--bank {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
