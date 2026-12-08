<script setup lang="ts">
import { StatCard } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { ALL_DATES } from '../lib/expensePeriod';

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const review = useLive('expense.expense.list', { status: 'to_review', limit: 1, offset: 0 });
const summary = useLive('expense.balance.summary', { period: 'this_month' });
const amount = (value: number | null | undefined) => value === null || value === undefined ? null : formatMoney(value, locale.value, money.value);
const loading = computed(() => (!review.data.value && review.status.value === 'loading') || (!summary.data.value && summary.status.value === 'loading'));
const failed = computed(() => review.status.value === 'error' || summary.status.value === 'error');
const trend = computed(() => {
  const result = summary.data.value?.result;
  if (result === null || result === undefined) return undefined;
  return { direction: result >= 0 ? 'up' as const : 'down' as const, label: t(result >= 0 ? 'expense.balance.positiveResult' : 'expense.balance.negativeResult') };
});
</script>

<template>
  <section
    class="expense-panel"
    data-testid="expense-panel"
  >
    <StatCard
      :label="$t('expense.panel.result')"
      icon="ion:wallet-outline"
      :tone="3"
      :value="amount(summary.data.value?.result)"
      :note="summary.data.value ? $t('expense.panel.monthSummary', { income: amount(summary.data.value.income), expenses: amount(summary.data.value.expenses) }) : undefined"
      :trend="trend"
      to="/expense/dashboard"
      :loading="loading"
      :error="failed"
      :empty-label="$t('expense.balance.noPermission')"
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
        :to="`/expense/expenses?status=confirmed&paid=false&period=${ALL_DATES}`"
        data-testid="expense-panel-payable"
      >
        {{ $t('expense.panel.payable', { amount: amount(summary.data.value?.payable) ?? '—' }) }}
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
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
