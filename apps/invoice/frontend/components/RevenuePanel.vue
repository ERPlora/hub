<script setup lang="ts">
// «Revenue of December», large (INVOICE-F44): a figure card, with the figure card's own look (the theme's stat-card
// sheet), that also draws the month's running revenue over the month before's and ends with the invoices, the tickets
// and what is still to be collected. The whole card leads to the report; while it loads or fails it is the library's
// figure card, which opens nothing, and with nothing issued it offers a new invoice instead.
import { LineChart, StatCard } from '@erplora/ui/components';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import { useLocale, useT } from '../composables/useT';
import { useRevenue } from '../composables/useRevenue';
import { formatMoney, useBusinessMoney } from '../lib/format';
import { dailyChart, isEmpty, monthName, panelNote, panelTitle, taxName, trendOf } from '../lib/revenue';

const TREND = {
  up: { icon: 'ion:trending-up-outline', tone: 'success' },
  down: { icon: 'ion:trending-down-outline', tone: 'danger' },
  flat: { icon: 'ion:remove-outline', tone: 'neutral' },
} as const;

const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const session = useSession();
const router = useRouter();
const { data, loading, failed, retry } = useRevenue('invoice.invoice.revenue', () => 'this_month');

const amount = (cents: number) => formatMoney(cents, locale.value, money.value);
const linked = computed(() => Boolean(data.value && !isEmpty(data.value)));
const title = computed(() => (data.value ? panelTitle(data.value, locale.value, t) : t('invoice.revenue.report.revenue')));
const tax = computed(() => (data.value ? taxName(data.value, t) : ''));
const trend = computed(() => (data.value ? trendOf(data.value, locale.value, t) : undefined));
const chart = computed(() => (data.value ? dailyChart(data.value, locale.value) : { labels: [], series: [] }));
const description = computed(() => {
  const revenue = data.value;
  if (!revenue) return '';
  const month = monthName(revenue.date_from, locale.value);
  if (!revenue.previous) return t('invoice.revenue.dailyDescriptionAlone', { tax: tax.value, month });
  return t('invoice.revenue.dailyDescription', { tax: tax.value, month, previous: monthName(revenue.previous.date_from, locale.value) });
});
</script>

<template>
  <StatCard
    v-if="loading || failed || !data"
    :label="title"
    icon="ion:wallet-outline"
    :tone="1"
    :loading="loading"
    :error="failed"
    testid="invoice-revenue-panel"
    @retry="retry"
  />
  <component
    :is="linked ? RouterLink : 'article'"
    v-else
    v-bind="linked ? { to: '/invoice/revenue' } : {}"
    class="ep-stat-card ep-surface ep-stat-card--soft revenue-panel"
    :class="{ 'ep-stat-card--link': linked }"
    data-tone="1"
    :data-state="linked ? 'ready' : 'empty'"
    :aria-label="linked ? t('invoice.revenue.panelLabel', { title, amount: amount(data.base), tax }) : undefined"
    data-testid="invoice-revenue-panel"
  >
    <div class="ep-stat-card__head">
      <span class="ep-icon-tile ep-stat-card__icon"><HubIcon name="ion:wallet-outline" /></span>
      <span class="ep-stat-card__heading">
        <span class="ep-stat-card__label">{{ title }}</span>
        <span class="ep-stat-card__note">{{ panelNote(data, t) }}</span>
      </span>
      <HubIcon
        v-if="linked"
        class="ep-stat-card__chevron"
        name="ion:chevron-forward-outline"
      />
    </div>
    <template v-if="linked">
      <div class="revenue-panel__body">
        <div class="revenue-panel__figure">
          <p class="ep-stat-card__value">
            {{ amount(data.base) }}
          </p>
          <p
            class="revenue-panel__gross"
            data-testid="invoice-revenue-gross"
          >
            {{ t('invoice.revenue.withTax', { amount: amount(data.total), tax }) }}
          </p>
          <p
            v-if="trend"
            class="ep-stat-card__meta ep-stat-card__trend"
            :data-trend="TREND[trend.direction].tone"
          >
            <HubIcon :name="TREND[trend.direction].icon" />
            <span class="ep-stat-card__text">{{ trend.label }}</span>
          </p>
        </div>
        <LineChart
          class="revenue-panel__chart"
          :labels="chart.labels"
          :series="chart.series"
          :description="description"
          :format="amount"
        />
      </div>
      <dl class="revenue-panel__foot">
        <div data-testid="invoice-revenue-invoices">
          <dt>{{ t('invoice.revenue.invoices') }}</dt>
          <dd>{{ amount(data.invoices) }}</dd>
        </div>
        <div data-testid="invoice-revenue-tickets">
          <dt>{{ t('invoice.revenue.tickets') }}</dt>
          <dd>{{ amount(data.tickets) }}</dd>
        </div>
        <div
          v-if="data.pending_count"
          class="revenue-panel__pending"
          data-testid="invoice-revenue-pending"
        >
          <dt>{{ t('invoice.revenue.pending') }}</dt>
          <dd>{{ t('invoice.revenue.pendingCount', { amount: amount(data.pending), n: data.pending_count }) }}</dd>
        </div>
      </dl>
    </template>
    <div
      v-else
      class="revenue-panel__empty"
      data-testid="invoice-revenue-empty"
    >
      <HubIcon name="ion:receipt-outline" />
      <p>{{ t('invoice.revenue.empty') }}</p>
      <IonButton
        v-if="session.can('invoice.add_invoice')"
        data-testid="invoice-revenue-new"
        @click="router.push('/invoice/invoices/new')"
      >
        {{ t('invoice.revenue.newInvoice') }}
      </IonButton>
    </div>
  </component>
</template>

<style scoped>
.revenue-panel {
  container-type: inline-size;
  min-height: 0;
}
.revenue-panel__body {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: end;
  gap: 0.75rem 2rem;
}
.revenue-panel__figure {
  min-width: 0;
  align-self: center;
}
.revenue-panel .ep-stat-card__value {
  margin-top: 0.75rem;
  font-size: clamp(1.75rem, 5cqi, 2.5rem);
  white-space: nowrap;
}
.revenue-panel__gross {
  margin: 0.25rem 0 0;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.revenue-panel__chart :deep(.ep-chart__plot) {
  grid-template-rows: 8.5rem auto;
}
/* The card says the chart in its own name: the caption stays for a screen reader only. */
.revenue-panel__chart :deep(.ep-chart__caption) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.revenue-panel__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  margin: 0.875rem 0 0;
  padding-top: 0.75rem;
  border-top: 1px solid var(--ep-border);
  font-size: 0.8125rem;
  line-height: 1.4;
}
.revenue-panel__foot > div {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 0.375rem;
  min-width: 0;
}
.revenue-panel__foot dt {
  color: var(--ep-text-muted);
}
.revenue-panel__foot dd {
  margin: 0;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.revenue-panel__pending {
  margin-inline-start: auto;
}
.revenue-panel__empty {
  display: grid;
  justify-items: center;
  gap: 0.5rem;
  padding: 1.5rem 0.5rem 0.5rem;
  text-align: center;
}
.revenue-panel__empty > p {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}
.revenue-panel__empty > :first-child {
  color: var(--ep-text-muted);
  font-size: 44px;
  opacity: 0.6;
}
@container (max-width: 40rem) {
  .revenue-panel__body {
    grid-template-columns: minmax(0, 1fr);
  }
  .revenue-panel__chart :deep(.ep-chart__plot) {
    grid-template-rows: 7.5rem auto;
  }
  .revenue-panel__pending {
    flex-basis: 100%;
    margin-inline-start: 0;
  }
}
</style>
