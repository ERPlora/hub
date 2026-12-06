<script setup lang="ts">
import { StatCard, type StatCardTone } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { ALL_DATES } from '../lib/expensePeriod';

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const review = useLive('expense.expense.list', { status: 'to_review', limit: 1, offset: 0 });
const summary = useLive('expense.balance.summary', { period: 'this_month' });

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
      to: { path: '/expense', query: { status: 'to_review', period: ALL_DATES } },
    },
    {
      key: 'pending', label: t('expense.stats.pending'), icon: 'ion:time-outline', tone: 2,
      value: amount(data?.payable), to: { path: '/expense', query: { status: 'confirmed', paid: 'false', period: ALL_DATES } },
    },
    {
      key: 'month', label: t('expense.stats.month'), icon: 'ion:calendar-outline', tone: 3,
      value: amount(data?.expenses),
      to: { path: '/expense', query: { status: 'confirmed', date_from: data?.date_from ?? '', date_to: data?.date_to ?? '' } },
    },
  ];
});
</script>

<template>
  <div
    class="ep-stat-grid expense-stats expense-stats--compact"
    data-testid="expense-stats"
  >
    <StatCard
      v-for="card in cards"
      :key="card.key"
      :label="card.label"
      :icon="card.icon"
      :tone="card.tone"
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
.expense-stats {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-block-end: 12px;
}
.expense-stats > * {
  grid-column: auto;
}
@container (max-width: 40rem) {
  .expense-stats :deep(.ep-stat-card) {
    min-height: 7rem;
    padding: 8px;
  }
  .expense-stats :deep(.ep-stat-card__value) {
    margin-top: 8px;
    font-size: 1.05rem;
    letter-spacing: -0.02em;
  }
}
</style>
