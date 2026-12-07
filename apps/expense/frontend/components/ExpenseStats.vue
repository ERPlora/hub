<script setup lang="ts">
import { InlineFeedback, StatCard, type StatCardTone } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { ALL_DATES } from '../lib/expensePeriod';

const LIST = '/expense/expenses';

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const review = useLive('expense.expense.list', { status: 'to_review', limit: 1, offset: 0 });
const summary = useLive('expense.balance.summary', { period: 'this_month' });
const inactive = computed(() => [review.error.value, summary.error.value].some((failure) => failure?.code === 'app_inactive'));

function amount(value: number | null | undefined): string | null {
  return value === null || value === undefined ? null : formatMoney(value, locale.value, money.value);
}

interface Card {
  key: string;
  label: string;
  icon: string;
  tone: StatCardTone;
  value: string | null;
  to: RouteLocationRaw;
}

const cards = computed<Card[]>(() => {
  const data = summary.data.value;
  return [
    {
      key: 'review', label: t('expense.stats.review'), icon: 'ion:alert-circle-outline', tone: 1,
      value: review.data.value ? String(review.data.value.total) : null,
      to: { path: LIST, query: { status: 'to_review', period: ALL_DATES } },
    },
    {
      key: 'pending', label: t('expense.stats.pending'), icon: 'ion:time-outline', tone: 2,
      value: amount(data?.payable), to: { path: LIST, query: { status: 'confirmed', paid: 'false', period: ALL_DATES } },
    },
    {
      key: 'month', label: t('expense.stats.month'), icon: 'ion:calendar-outline', tone: 3,
      value: amount(data?.expenses),
      to: { path: LIST, query: { status: 'confirmed', date_from: data?.date_from ?? '', date_to: data?.date_to ?? '' } },
    },
  ];
});
</script>

<template>
  <InlineFeedback
    v-if="inactive"
    tone="warning"
    :heading="$t('expense.live.appInactive')"
  >
    {{ (review.error.value ?? summary.error.value)?.message }}
  </InlineFeedback>
  <div
    v-else
    class="ep-stat-grid expense-stats"
    data-testid="expense-stats"
  >
    <StatCard
      v-for="card in cards"
      :key="card.key"
      :label="card.label"
      :icon="card.icon"
      :tone="card.tone"
      variant="live"
      :value="card.value"
      :to="card.to"
      :loading="card.key === 'review' ? !review.data.value && review.status.value === 'loading' : !summary.data.value && summary.status.value === 'loading'"
      :error="card.key === 'review' ? review.status.value === 'error' : summary.status.value === 'error'"
      :empty-label="t('expense.stats.unavailable')"
      :testid="`expense-stat-${card.key}`"
      @retry="card.key === 'review' ? review.refresh() : summary.refresh()"
    />
  </div>
</template>

<style scoped>
/* Three figures: one row of three, one under the other where three no longer fit. */
.expense-stats {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.expense-stats > * {
  grid-column: auto;
}
@container (max-width: 36rem) {
  .expense-stats > * {
    grid-column: 1 / -1;
  }
}
</style>
