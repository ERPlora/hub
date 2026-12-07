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
const noData = useLive('expense.expense.list', { no_data: true, limit: 1, offset: 0 });
const summary = useLive('expense.balance.summary', { period: 'this_month' });
const inactive = computed(() => [review.error.value, summary.error.value].some((failure) => failure?.code === 'app_inactive'));
const sources = { review, noData, summary };

function amount(value: number | null | undefined): string | null {
  return value === null || value === undefined ? null : formatMoney(value, locale.value, money.value);
}

interface Card {
  key: string;
  source: keyof typeof sources;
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
      key: 'review', source: 'review', label: t('expense.stats.review'), icon: 'ion:alert-circle-outline', tone: 1,
      value: review.data.value ? String(review.data.value.total) : null,
      to: { path: LIST, query: { status: 'to_review', period: ALL_DATES } },
    },
    {
      key: 'no-data', source: 'noData', label: t('expense.stats.noData'), icon: 'ion:warning-outline', tone: 4,
      value: noData.data.value ? String(noData.data.value.total) : null,
      to: { path: LIST, query: { no_data: 'true', period: ALL_DATES } },
    },
    {
      key: 'pending', source: 'summary', label: t('expense.stats.pending'), icon: 'ion:time-outline', tone: 2,
      value: amount(data?.payable), to: { path: LIST, query: { status: 'confirmed', paid: 'false', period: ALL_DATES } },
    },
    {
      key: 'month', source: 'summary', label: t('expense.stats.month'), icon: 'ion:calendar-outline', tone: 3,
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
    class="ep-stat-grid"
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
      :loading="!sources[card.source].data.value && sources[card.source].status.value === 'loading'"
      :error="sources[card.source].status.value === 'error'"
      :empty-label="t('expense.stats.unavailable')"
      :testid="`expense-stat-${card.key}`"
      @retry="sources[card.source].refresh()"
    />
  </div>
</template>
