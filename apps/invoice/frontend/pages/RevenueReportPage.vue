<script setup lang="ts">
// Invoicing → Revenue (INVOICE-F45): the report the Home's «Revenue of December» leads to. The period, on the
// business's calendar (this month, last month, the quarter, the year; kept in the address), and the days it counts;
// four figures in the row in colour (revenue without tax with its change, the tax charged, what is still to be
// collected, the documents and the average one); the last twelve months with the period's own highlighted; the taxable
// base by rate and the five best customers. Everything follows the documents as they are issued, rectified and paid. «Download in Excel» saves the
// period's documents as the invoice list's export writes them.
import { BarChart, BarList, type BarListItem, StatCard, type StatCardTone } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, TopbarButton } from '@erplora/ui/shell';
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';
import { computed } from 'vue';

import { useAddressChoice } from '../../../../base/frontend/lib/address-choice';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useFileDownload } from '../../../../base/frontend/lib/server-file';
import { useRevenue, useRevenueBreakdown } from '../composables/useRevenue';
import { useLocale, useT } from '../composables/useT';
import { formatMoney, formatPercent, useBusinessMoney } from '../lib/format';
import { monthsChart, PERIODS, rangeText, taxName, trendOf } from '../lib/revenue';
import type { RevenueIn } from '../../../../frontend/generated/operation-types/invoice';
import '../components/revenue-charts.css';

const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const tabs = useAppTabs('invoice');
const client = useLiveClient();
const excel = useFileDownload('invoice.revenue.report.exportFailed');

const period = useAddressChoice<NonNullable<RevenueIn['period']>>('period', PERIODS);
const summary = useRevenue(() => period.value);
const breakdown = useRevenueBreakdown(() => period.value);

const amount = (cents: number) => formatMoney(cents, locale.value, money.value);
const tax = computed(() => (summary.data.value ? taxName(summary.data.value, t) : ''));

interface Card {
  key: string;
  label: string;
  icon: string;
  tone: StatCardTone;
  value: string | null;
  note?: string;
}

const cards = computed<Card[]>(() => {
  const revenue = summary.data.value;
  const named = { tax: tax.value };
  return [
    { key: 'revenue', label: t('invoice.revenue.report.revenue'), icon: 'ion:wallet-outline', tone: 1, value: revenue ? amount(revenue.base) : null, note: t('invoice.revenue.withoutTax', named) },
    { key: 'tax', label: t('invoice.revenue.report.taxCharged', named), icon: 'ion:receipt-outline', tone: 4, value: revenue ? amount(revenue.tax) : null, note: revenue && t('invoice.revenue.report.totalWithTax', { ...named, amount: amount(revenue.total) }) },
    { key: 'pending', label: t('invoice.revenue.pending'), icon: 'ion:time-outline', tone: 5, value: revenue ? amount(revenue.pending_amount) : null, note: revenue && t('invoice.revenue.report.pendingNote', { ...named, n: revenue.pending_count }) },
    { key: 'documents', label: t('invoice.revenue.report.documents'), icon: 'ion:documents-outline', tone: 2, value: revenue ? String(revenue.documents) : null, note: revenue && t('invoice.revenue.report.average', { amount: amount(revenue.average) }) },
  ];
});
const trend = computed(() => (summary.data.value ? trendOf(summary.data.value, locale.value, t) : undefined));
const months = computed(() => (breakdown.data.value ? monthsChart(breakdown.data.value, locale.value, t) : { labels: [], series: [], highlight: undefined }));
const rates = computed<BarListItem[]>(() =>
  (breakdown.data.value?.rates ?? []).map((row) => ({ label: formatPercent(row.rate, locale.value), value: row.base, text: amount(row.base) })),
);
const customers = computed<BarListItem[]>(() =>
  (breakdown.data.value?.customers ?? []).map((row) => ({ label: row.name, value: row.base, text: amount(row.base) })),
);

function exportExcel(): void {
  const revenue = summary.data.value;
  if (!revenue) return;
  void excel.download(() =>
    client.api.call('invoice.invoice.export', {
      issue_date_from: revenue.date_from,
      issue_date_to: revenue.up_to,
      as_income: true,
    }),
  );
}
</script>

<template>
  <AppPage
    :title="t('invoice.revenue.title')"
    :tabs="tabs"
    :tabs-label="t('invoice.tabs.label')"
    class="revenue-charts"
  >
    <template #actions>
      <TopbarButton
        icon="ion:download-outline"
        :label="excel.preparing.value ? t('invoice.revenue.report.exportPending') : t('invoice.revenue.report.export')"
        :disabled="!summary.data.value || excel.preparing.value"
        data-testid="invoice-revenue-export"
        @press="exportExcel"
      />
    </template>
    <!-- Scrollable: no period narrower than its word, so «Mes pasado» is never cut on a phone. -->
    <ion-segment
      class="revenue-report__periods"
      scrollable
      data-testid="invoice-revenue-periods"
      :aria-label="t('invoice.revenue.report.periodLabel')"
      :value="period"
      @ion-change="period = $event.detail.value as NonNullable<RevenueIn['period']>"
    >
      <ion-segment-button
        v-for="choice in PERIODS"
        :key="choice"
        :value="choice"
        :data-testid="`invoice-revenue-period-${choice}`"
      >
        <ion-label>{{ t(`invoice.revenue.report.periods.${choice}`) }}</ion-label>
      </ion-segment-button>
    </ion-segment>
    <p
      class="revenue-report__range"
      data-testid="invoice-revenue-range"
    >
      {{ summary.data.value ? rangeText(summary.data.value, locale) : '' }}
    </p>
    <div class="ep-stat-grid">
      <StatCard
        v-for="card in cards"
        :key="card.key"
        :label="card.label"
        :icon="card.icon"
        :tone="card.tone"
        variant="live"
        :value="card.value"
        :note="card.note"
        :trend="card.key === 'revenue' ? trend : undefined"
        :loading="summary.loading.value"
        :error="summary.failed.value"
        :testid="`invoice-revenue-${card.key}`"
        @retry="summary.retry"
      />
    </div>
    <section class="ep-surface revenue-report__panel">
      <header class="revenue-report__head">
        <h3>{{ t('invoice.revenue.report.byMonth') }}</h3>
        <span>{{ t('invoice.revenue.report.byMonthAside', { tax }) }}</span>
      </header>
      <BarChart
        :labels="months.labels"
        :series="months.series"
        :highlight="months.highlight"
        :description="t('invoice.revenue.report.byMonthDescription', { tax })"
        :format="amount"
        :loading="breakdown.loading.value"
        :error="breakdown.failed.value"
        testid="invoice-revenue-months"
        @retry="breakdown.retry"
      />
    </section>
    <div class="revenue-report__lists">
      <section class="ep-surface revenue-report__panel">
        <header class="revenue-report__head">
          <h3>{{ t('invoice.revenue.report.byRate', { tax }) }}</h3>
          <span>{{ t('invoice.revenue.report.byRateAside') }}</span>
        </header>
        <BarList
          :items="rates"
          :tone="4"
          :description="t('invoice.revenue.report.byRateDescription', { tax })"
          :loading="breakdown.loading.value"
          :error="breakdown.failed.value"
          testid="invoice-revenue-rates"
          @retry="breakdown.retry"
        />
      </section>
      <section class="ep-surface revenue-report__panel">
        <header class="revenue-report__head">
          <h3>{{ t('invoice.revenue.report.customers') }}</h3>
          <span>{{ t('invoice.revenue.withoutTax', { tax }) }}</span>
        </header>
        <BarList
          :items="customers"
          :tone="1"
          :description="t('invoice.revenue.report.customersDescription', { tax })"
          :empty-label="t('invoice.revenue.report.noCustomers')"
          :loading="breakdown.loading.value"
          :error="breakdown.failed.value"
          testid="invoice-revenue-customers"
          @retry="breakdown.retry"
        />
      </section>
    </div>
  </AppPage>
</template>

<style scoped>
.revenue-report__periods {
  max-width: 30rem;
}
.revenue-report__periods ion-segment-button {
  min-width: 0;
  min-height: 40px;
  --padding-start: 6px;
  --padding-end: 6px;
}
.revenue-report__periods ion-label {
  font-size: 0.8125rem;
  white-space: nowrap;
}
.revenue-report__range {
  margin: 0.75rem 0 1rem;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
}
.revenue-report__panel {
  min-width: 0;
  margin-top: 0.875rem;
  padding: 1rem;
}
.revenue-report__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.75rem;
  margin-bottom: 0.75rem;
}
.revenue-report__head h3 {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 650;
}
.revenue-report__head span {
  margin-left: auto;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
}
.revenue-report__lists {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 0.875rem;
}
@media (max-width: 640px) {
  .revenue-report__lists {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
