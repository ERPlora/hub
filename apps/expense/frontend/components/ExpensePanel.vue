<script setup lang="ts">
import { StatCard } from '@erplora/ui/components';
import { fieldErrors, useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useBusinessToday } from '../../../../base/frontend/lib/zone';
import { useHomePeriod } from '../composables/useHomePeriod';
import { ALL_DATES } from '../lib/expensePeriod';
import ExpensePeriodPicker from './ExpensePeriodPicker.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const review = useLive('expense.expense.list', { status: 'to_review', limit: 1, offset: 0 });
const today = useBusinessToday();
const { selection, choose } = useHomePeriod(() => today.value);
const summary = useLive('expense.balance.summary', () => ({ period: selection.value.period }));
const owed = useLive('expense.balance.payable', {});
// A period the server refuses (one that has not started yet) has nothing to count: its reason goes under the picker.
const periodError = computed(() => fieldErrors(summary.error.value).period);
// A live query keeps its last answer while the next one loads: figures of another period are never shown.
const shown = computed(() => (summary.data.value?.period === selection.value.period ? summary.data.value : undefined));
const dashboard = computed(() => ({ path: '/expense/dashboard', query: { period: selection.value.period } }));
const amount = (value: number | null | undefined) => value === null || value === undefined ? null : formatMoney(value, locale.value, money.value);
const reading = computed(() => [review, owed].some((read) => !read.data.value && read.pending.value));
const summaryFailed = computed(() => readFailed(summary.status.value, summary.error.value, summary.data.value !== undefined));
const loading = computed(() => reading.value || (!shown.value && !summaryFailed.value));
const failed = computed(
  () => [review, owed].some((read) => readFailed(read.status.value, read.error.value, read.data.value !== undefined)) || (summaryFailed.value && !periodError.value),
);
const trend = computed(() => {
  const result = shown.value?.result;
  if (result === null || result === undefined) return undefined;
  return { direction: result >= 0 ? 'up' as const : 'down' as const, label: t(result >= 0 ? 'expense.balance.positiveResult' : 'expense.balance.negativeResult') };
});
</script>

<template>
  <section
    class="expense-panel"
    data-testid="expense-panel"
  >
    <ExpensePeriodPicker
      :period="selection.period"
      :error="periodError"
      @update="choose"
    />
    <StatCard
      :label="$t(`expense.panel.result.${selection.kind}`)"
      icon="ion:wallet-outline"
      :tone="3"
      :value="amount(shown?.result)"
      :note="shown ? $t('expense.panel.monthSummary', { income: amount(shown.income), expenses: amount(shown.expenses) }) : undefined"
      :trend="trend"
      :to="dashboard"
      :loading="loading"
      :error="failed"
      :empty-label="periodError ? undefined : $t('expense.balance.noPermission')"
      testid="expense-panel-balance"
      @retry="review.refresh(); summary.refresh()"
    />
    <div class="expense-panel__links">
      <RouterLink
        :to="`/expense/expenses?status=to_review&period=${ALL_DATES}`"
        data-testid="expense-panel-review"
      >
        {{ $t('expense.panel.review', { n: review.data.value?.total ?? '—' }) }}
      </RouterLink>
      <RouterLink
        :to="`/expense/expenses?status=unpaid&period=${ALL_DATES}`"
        data-testid="expense-panel-payable"
      >
        {{ $t('expense.panel.payable', { amount: amount(owed.data.value?.payable) ?? '—' }) }}
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
.expense-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.expense-panel__links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding: 0 12px;
  font-size: 0.8125rem;
}
.expense-panel__links a {
  min-height: 44px;
  align-content: center;
}
</style>
