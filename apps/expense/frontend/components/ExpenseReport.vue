<script setup lang="ts">
import { BarChart, InlineFeedback } from '@erplora/ui/components';
import { fieldErrors, useLive } from '@erplora/ui/sdk';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useBusinessToday } from '../../../../base/frontend/lib/zone';
import { formatDate } from '../../../invoice/frontend/lib/format';
import { ALL_DATES, readExpensePeriod, type ExpensePeriodSelection } from '../lib/expensePeriod';
import { EXPENSES_TONE, monthsChart } from '../lib/report';
import ExpenseBars, { type ExpenseBar } from './ExpenseBars.vue';
import ExpensePeriodPicker from './ExpensePeriodPicker.vue';
import ReportFigures from './ReportFigures.vue';
import ReportRestricted from './ReportRestricted.vue';
import ReportSection from './ReportSection.vue';
import ReviewList from './ReviewList.vue';
import UpcomingList from './UpcomingList.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const LIST = '/expense/expenses';
const TO_REVIEW = { path: LIST, query: { status: 'to_review', period: ALL_DATES } };
const UNPAID = { path: LIST, query: { status: 'unpaid', period: ALL_DATES } };

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const route = useRoute();
const router = useRouter();
const today = useBusinessToday();
const period = computed(() => readExpensePeriod(today.value, { period: typeof route.query.period === 'string' ? route.query.period : undefined }));
const summary = useLive('expense.balance.summary', () => ({ period: period.value.period }));
const breakdown = useLive('expense.balance.breakdown', () => ({ period: period.value.period }));
// What is owed and when it falls due are of any date: a period the server refuses keeps them.
const owed = useLive('expense.balance.payable', {});
// A period the server refuses (one that has not started yet) has nothing to count: its reason goes under the picker and
// the report stays empty, never a failed load with a Retry that cannot help.
const periodError = computed(() => fieldErrors(summary.error.value).period);
const amount = (value: number | null) => (value === null ? '—' : formatMoney(value, locale.value, money.value));
// A live query keeps its last answer while the next one loads: figures of another period are never shown.
const shown = computed(() => (summary.data.value?.period === period.value.period ? summary.data.value : undefined));
const shownBreakdown = computed(() => (breakdown.data.value?.period === period.value.period ? breakdown.data.value : undefined));
const inactive = computed(() => summary.error.value?.code === 'app_inactive');
const failed = computed(() => readFailed(summary.status.value, summary.error.value, summary.data.value !== undefined) && !periodError.value);
const breakdownUnread = computed(() => readFailed(breakdown.status.value, breakdown.error.value, breakdown.data.value !== undefined));
const breakdownFailed = computed(() => breakdownUnread.value && !fieldErrors(breakdown.error.value).period);
const loading = computed(() => !shown.value && !readFailed(summary.status.value, summary.error.value, summary.data.value !== undefined));
const breakdownLoading = computed(() => !shownBreakdown.value && !breakdownUnread.value);
const owedLoading = computed(() => !owed.data.value && owed.pending.value);
const owedFailed = computed(() => readFailed(owed.status.value, owed.error.value, owed.data.value !== undefined));
const restricted = computed(() => {
  const data = shown.value;
  const figures = data ? [data.income, data.expenses, data.result, data.vat_output, data.vat_input, data.vat_due, data.vat_to_offset] : [];
  return [...figures, owed.data.value?.payable].some((value) => value === null);
});
const range = computed(() => (shown.value ? `${formatDate(shown.value.date_from, locale.value)} – ${formatDate(shown.value.date_to, locale.value)}` : ''));
const inPeriod = computed(() => ({ period: period.value.period, date_from: period.value.date_from, date_to: period.value.date_to }));
const confirmedInPeriod = computed(() => ({ path: LIST, query: { status: 'confirmed', ...inPeriod.value } }));
const months = computed(() => monthsChart(shownBreakdown.value?.months ?? [], locale.value, t('expense.report.byMonth')));

const categories = computed<ExpenseBar[]>(() => (shownBreakdown.value?.categories ?? []).map((row) => ({
  key: row.category || 'none',
  label: t(`expense.categories.${row.category || 'none'}`),
  value: row.amount,
  text: amount(row.amount),
  to: row.category ? { path: LIST, query: { category: row.category, ...inPeriod.value } } : undefined,
})));
const suppliers = computed<ExpenseBar[]>(() => (shownBreakdown.value?.suppliers ?? []).map((row) => ({
  key: row.id,
  label: row.name,
  value: row.amount,
  text: amount(row.amount),
  to: { path: LIST, query: { supplier_id: row.id, ...inPeriod.value } },
})));

function selectPeriod(selection: ExpensePeriodSelection | null): void {
  if (!selection) return;
  void router.replace({ path: '/expense/dashboard', query: { ...route.query, period: selection.period } });
}
</script>

<template>
  <section
    class="expense-report"
    data-testid="expense-report"
  >
    <InlineFeedback
      v-if="inactive"
      tone="warning"
      :heading="$t('expense.live.appInactive')"
    >
      {{ summary.error.value?.message }}
    </InlineFeedback>
    <ReportRestricted v-else-if="restricted" />
    <template v-else>
      <div class="expense-report__head">
        <ExpensePeriodPicker
          :period="period.period"
          :error="periodError"
          @update="selectPeriod"
        />
        <p
          v-if="period.kind !== 'range'"
          class="expense-report__range"
        >
          {{ range }}
        </p>
      </div>
      <InlineFeedback
        v-if="failed"
        class="expense-report__failed"
        tone="danger"
        :heading="$t('expense.balance.loadError')"
      >
        {{ summary.error.value?.message }}
        <template #actions>
          <ion-button
            data-testid="expense-balance-retry"
            @click="summary.refresh()"
          >
            {{ $t('expense.live.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <ReportFigures
        :period="period"
        :balance="shown"
        :loading="loading"
        :failed="failed"
        @retry="summary.refresh()"
      />
      <ReportSection
        :title="$t('expense.report.byMonth')"
        :aside="$t('expense.report.byMonthAside')"
        :to="confirmedInPeriod"
        :link-label="$t('expense.report.openPeriod')"
        testid="expense-report-months"
      >
        <BarChart
          :labels="months.labels"
          :series="months.series"
          :highlight="months.highlight"
          :description="$t('expense.report.byMonthDescription')"
          :format="(value: number) => formatMoney(value, locale, money)"
          :loading="breakdownLoading"
          :error="breakdownFailed"
          testid="expense-report-months-chart"
          @retry="breakdown.refresh()"
        />
      </ReportSection>
      <div class="expense-report__columns">
        <ReportSection
          :title="$t('expense.balance.byCategory')"
          :aside="$t('expense.balance.withoutVat')"
        >
          <ExpenseBars
            :items="categories"
            :tone="EXPENSES_TONE"
            testid="expense-category"
            :empty-label="$t('expense.balance.noCategories')"
            :loading="breakdownLoading"
            :error="breakdownFailed"
            @retry="breakdown.refresh()"
          />
        </ReportSection>
        <ReportSection
          :title="$t('expense.report.suppliers')"
          :aside="$t('expense.balance.withoutVat')"
        >
          <ExpenseBars
            :items="suppliers"
            :tone="EXPENSES_TONE"
            testid="expense-supplier"
            :empty-label="$t('expense.balance.noCategories')"
            :loading="breakdownLoading"
            :error="breakdownFailed"
            @retry="breakdown.refresh()"
          />
        </ReportSection>
      </div>
      <div class="expense-report__columns">
        <ReportSection
          :title="$t('expense.report.latestToReview')"
          :to="TO_REVIEW"
          :link-label="$t('expense.report.openToReview')"
          testid="expense-report-review"
        >
          <ReviewList />
        </ReportSection>
        <ReportSection
          :title="$t('expense.balance.upcoming')"
          :to="UNPAID"
          :link-label="$t('expense.report.openUnpaid')"
          testid="expense-report-upcoming"
        >
          <UpcomingList
            :rows="owed.data.value?.upcoming ?? []"
            :loading="owedLoading"
            :error="owedFailed"
            @retry="owed.refresh()"
          />
        </ReportSection>
      </div>
    </template>
  </section>
</template>

<style scoped>
/* Two columns only when the report's box has room: beside the assistant, a tablet's leaves it about 460 px. */
.expense-report {
  container-type: inline-size;
}
.expense-report__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin-bottom: 14px;
}
.expense-report__range {
  margin: 0;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
}
.expense-report__failed {
  margin-bottom: 14px;
}
.expense-report__columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 0.875rem;
}
/* Each chart is named by its panel's heading: its caption stays for a screen reader only, as its table does. */
.expense-report :deep(.ep-chart__caption) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@container (max-width: 767px) {
  .expense-report__columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
