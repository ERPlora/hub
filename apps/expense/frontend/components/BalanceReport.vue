<script setup lang="ts">
import { InlineFeedback, StatCard, type StatCardTone, StatusPill } from '@erplora/ui/components';
import { fieldErrors, useLive } from '@erplora/ui/sdk';
import { IonButton, IonItem, IonLabel, IonList, IonSkeletonText } from '@ionic/vue';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { formatDate } from '../../../invoice/frontend/lib/format';
import { readExpensePeriod, type ExpensePeriodSelection } from '../lib/expensePeriod';
import type { Balance, ExpenseCategory } from '../operations/expense';
import ExpensePeriodPicker from './ExpensePeriodPicker.vue';

interface Card {
  key: string;
  label: string;
  icon: string;
  tone: StatCardTone;
  value: string | null;
  note?: string;
  trend?: { direction: 'up' | 'down'; label: string };
}

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const route = useRoute();
const router = useRouter();
const period = computed(() => readExpensePeriod(typeof route.query.period === 'string' ? route.query.period : undefined));
const summary = useLive('expense.balance.summary', () => ({ period: period.value.period }));
const breakdown = useLive('expense.balance.breakdown', () => ({ period: period.value.period }));
const periodError = computed(() => fieldErrors(summary.error.value).period);
const amount = (value: number | null | undefined) => value === null || value === undefined ? null : formatMoney(value, locale.value, money.value);
// A live query keeps its last answer while the next one loads: figures of another period are never shown.
const shown = computed(() => summary.data.value?.period === period.value.period ? summary.data.value : undefined);
const shownBreakdown = computed(() => breakdown.data.value?.period === period.value.period ? breakdown.data.value : undefined);
const restricted = computed(() => {
  const data = shown.value;
  return !!data && [data.income, data.expenses, data.result, data.vat_output, data.vat_input, data.vat_due, data.vat_to_offset, data.payable].some((value) => value === null);
});
const range = computed(() => shown.value ? `${formatDate(shown.value.date_from, locale.value)} – ${formatDate(shown.value.date_to, locale.value)}` : '');
const maxCategory = computed(() => Math.max(1, ...(shownBreakdown.value?.categories.map((row) => row.amount ?? 0) ?? [])));
const cards = computed<Card[]>(() => {
  const data: Partial<Balance> = shown.value ?? {};
  const resultTrend = data.result === null || data.result === undefined ? undefined : {
    direction: data.result >= 0 ? 'up' as const : 'down' as const,
    label: t(data.result >= 0 ? 'expense.balance.positiveResult' : 'expense.balance.negativeResult'),
  };
  return [
    { key: 'income', label: t('expense.balance.income'), icon: 'ion:trending-up-outline', tone: 1, value: amount(data.income), note: t('expense.balance.withoutVat') },
    { key: 'expenses', label: t('expense.balance.expenses'), icon: 'ion:trending-down-outline', tone: 2, value: amount(data.expenses), note: t('expense.balance.withoutVat') },
    { key: 'result', label: t('expense.balance.result'), icon: 'ion:wallet-outline', tone: 3, value: amount(data.result), trend: resultTrend },
    { key: 'vat-output', label: t('expense.balance.vatOutput'), icon: 'ion:receipt-outline', tone: 4, value: amount(data.vat_output) },
    { key: 'vat-input', label: t('expense.balance.vatInput'), icon: 'ion:receipt-outline', tone: 5, value: amount(data.vat_input) },
    {
      key: 'vat', label: t(data.vat_to_offset ? 'expense.balance.vatOffset' : 'expense.balance.vatDue'), icon: 'ion:card-outline', tone: 6,
      value: amount(data.vat_to_offset ? data.vat_to_offset : data.vat_due), note: t('expense.balance.estimatedVat'),
    },
    { key: 'payable', label: t('expense.balance.payable'), icon: 'ion:time-outline', tone: 1, value: amount(data.payable), note: data.payable_count === undefined ? undefined : t('expense.balance.payableCount', { n: data.payable_count }) },
  ];
});

function retry(): void {
  summary.refresh();
}

function selectPeriod(selection: ExpensePeriodSelection | null): void {
  if (!selection) return;
  void router.replace({ path: '/expense/balance', query: { ...route.query, period: selection.period } });
}

function openCategory(category: ExpenseCategory | ''): void {
  if (!category) return;
  void router.push({
    path: '/expense/expenses',
    query: { category, period: period.value.period, date_from: period.value.date_from, date_to: period.value.date_to },
  });
}
</script>

<template>
  <section
    class="expense-balance"
    data-testid="expense-balance"
  >
    <ExpensePeriodPicker
      :period="period.period"
      :error="periodError"
      @update="selectPeriod"
    />
    <p class="expense-balance__range">
      {{ range }}
    </p>
    <InlineFeedback
      v-if="restricted"
      tone="warning"
      :heading="$t('expense.balance.noPermission')"
    >
      {{ $t('expense.balance.noPermissionBody') }}
    </InlineFeedback>
    <InlineFeedback
      v-else-if="summary.status.value === 'error'"
      tone="danger"
      :heading="$t('expense.balance.loadError')"
    >
      {{ summary.error.value?.message }}
      <template #actions>
        <ion-button
          data-testid="expense-balance-retry"
          @click="retry"
        >
          {{ $t('expense.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <div
      v-else
      class="ep-stat-grid expense-balance__stats"
    >
      <StatCard
        v-for="card in cards"
        :key="card.key"
        :label="card.label"
        :icon="card.icon"
        :tone="card.tone"
        :value="card.value"
        :note="card.note"
        :trend="card.trend"
        :loading="!shown"
        :testid="`expense-balance-${card.key}`"
      />
    </div>
    <div
      v-if="!restricted"
      class="expense-balance__columns"
    >
      <section class="ep-surface expense-balance__panel">
        <h2>{{ $t('expense.balance.byCategory') }}</h2>
        <ion-skeleton-text
          v-if="!shownBreakdown && breakdown.status.value !== 'error'"
          animated
        />
        <InlineFeedback
          v-else-if="breakdown.status.value === 'error'"
          tone="danger"
          :heading="$t('expense.balance.loadError')"
        >
          {{ breakdown.error.value?.message }}
        </InlineFeedback>
        <p
          v-else-if="!shownBreakdown?.categories.length"
          class="expense-balance__muted"
        >
          {{ $t('expense.balance.noCategories') }}
        </p>
        <ul
          v-else
          class="expense-balance__categories"
          role="list"
        >
          <li
            v-for="row in shownBreakdown.categories"
            :key="row.category"
          >
            <button
              type="button"
              class="expense-balance__category"
              :data-testid="`expense-category-${row.category || 'none'}`"
              :disabled="!row.category"
              @click="openCategory(row.category)"
            >
              <span>{{ $t(`expense.categories.${row.category || 'none'}`) }}</span>
              <span
                class="expense-balance__track"
                aria-hidden="true"
              ><span
                class="expense-balance__fill"
                :style="{ width: `${((row.amount ?? 0) / maxCategory) * 100}%` }"
              /></span>
              <strong>{{ amount(row.amount) ?? '—' }}</strong>
            </button>
          </li>
        </ul>
      </section>
      <section class="ep-surface expense-balance__panel">
        <h2>{{ $t('expense.balance.upcoming') }}</h2>
        <p
          v-if="shownBreakdown && !shownBreakdown.upcoming.length"
          class="expense-balance__muted"
        >
          {{ $t('expense.balance.noUpcoming') }}
        </p>
        <ion-list v-else>
          <ion-item
            v-for="row in shownBreakdown?.upcoming ?? []"
            :key="row.id"
            button
            :data-testid="`expense-due-${row.id}`"
            @click="router.push(`/expense/expenses/${row.id}`)"
          >
            <ion-label>
              <strong>{{ row.supplier_name }}</strong>
              <p>{{ row.number }} · {{ formatDate(row.due_date, locale) }}</p>
              <StatusPill
                v-if="row.overdue"
                :label="$t('expense.balance.overdue')"
                tone="danger"
                icon="ion:alert-circle-outline"
              />
            </ion-label>
            <template #end>
              <strong>{{ amount(row.total) ?? '—' }}</strong>
            </template>
          </ion-item>
        </ion-list>
      </section>
    </div>
  </section>
</template>

<style scoped>
.expense-balance__range,
.expense-balance__muted {
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
}
.expense-balance__range {
  margin: 8px 0 12px;
}
.expense-balance__stats {
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
}
.expense-balance__columns {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.75fr);
  gap: 14px;
  margin-top: 14px;
}
.expense-balance__panel {
  min-width: 0;
  padding: 16px;
}
.expense-balance__panel h2 {
  margin: 0 0 12px;
  font-size: 1rem;
}
.expense-balance__categories {
  margin: 0;
  padding: 0;
}
.expense-balance__category {
  display: grid;
  grid-template-columns: minmax(100px, 1fr) minmax(80px, 2fr) auto;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 6px 0;
  border: 0;
  background: none;
  color: inherit;
  text-align: start;
}
.expense-balance__category strong {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.expense-balance__track {
  height: 8px;
  border-radius: 4px;
  background: var(--ep-surface-muted);
}
.expense-balance__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--ep-data-2);
}
@media (max-width: 800px) {
  .expense-balance__columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 480px) {
  .expense-balance__category {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .expense-balance__track {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}
</style>
