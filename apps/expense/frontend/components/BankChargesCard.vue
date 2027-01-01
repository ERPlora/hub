<script setup lang="ts">
import { StatCard, type StatCardStatus } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { ExpensePeriodSelection } from '../lib/expensePeriod';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ period: ExpensePeriodSelection }>();

const BANK = '/expense/bank';
const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const dates = computed(() => ({ date_from: props.period.date_from, date_to: props.period.date_to }));
const { data, status, pending, refresh, error } = useLive('expense.charge.summary', () => dates.value);

const amount = (cents: number) => formatMoney(cents, locale.value, money.value);
/** With no statement uploaded there is nothing to tell: the card invites to upload one instead of saying zero. */
const uploaded = computed(() => (data.value?.statements ?? 0) > 0);
// The list opens on the charges without invoice by itself: a link that named that filter would make the list forget,
// on a reload, that the person took it away.
const to = computed<RouteLocationRaw>(() => (uploaded.value ? { path: BANK, query: dates.value } : BANK));
/** What they add up to; whoever does not see the business totals gets the count alone. */
const note = computed(() => {
  const sum = data.value?.missing_amount;
  return uploaded.value && typeof sum === 'number' ? t('expense.stats.missingChargesAmount', { amount: amount(sum) }) : undefined;
});
const difference = computed<StatCardStatus | undefined>(() => (data.value?.difference
  ? { tone: 'warning', label: t('expense.stats.linkedDifference', { amount: amount(data.value.difference) }) }
  : undefined));
</script>

<template>
  <StatCard
    :label="$t('expense.stats.missingCharges')"
    icon="ion:card-outline"
    :tone="2"
    :value="uploaded ? String(data?.missing) : null"
    :note="note"
    :status="difference"
    :to="to"
    :loading="!data && pending"
    :error="readFailed(status, error, data !== undefined)"
    :empty-label="$t('expense.bank.upload')"
    testid="expense-stat-bank"
    @retry="refresh()"
  />
</template>
