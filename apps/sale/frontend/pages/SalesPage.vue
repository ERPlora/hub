<script setup lang="ts">
// Sales & POS → Sales (SALE-F28–F31; the old `erp-sales-list`): «Sales», the period (Today to begin
// with, 7 days, 30 days, All) counted from the hub's business day, the six figures of the period (the
// whole business's or one's own sales') and the live `sale.sale.list` in a server-side DataTable — Date,
// Number, Customer, Payment, Status («<amount> left to refund» under a sale partly refunded), Total —,
// with search, the filters behind the table's funnel (date, payment, status, total on their columns; a
// date range replaces the period; an amount it cannot read, or a «to» day before its «from», is said
// under its field and does not filter) and
// 50 a page. A row opens its document, at an address of its own that the table keeps; «Document» and «Reprint» for everyone («Reprint» only on a device that prints
// the receipt, PRINTING-F26); «Void» and
// «Refund» for everyone too, only where they apply: whoever does them with a manager's approval reads so in their window
// (which asks for it on this very device: BASE-F84), whoever their role says no to is told and no window opens; a sale whose fiscal documents wait says «Document
// pending» under its status and offers «Issue now» (`sale.sale.issue_documents`) to whoever charges. Charges, voids and refunds come back through the
// stream by themselves: nothing here refetches. Everything the screen shows is the server's.
import {
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  DataTable,
  EmptyState,
  formatDateTime,
  InlineFeedback,
  StatusPill,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue';

import DocumentModal from '../components/document/DocumentModal.vue';
import ReconnectingNotice from '../components/ReconnectingNotice.vue';
import ReprintJob from '../components/document/ReprintJob.vue';
import { type DayBounds, type Period, PERIODS, periodBounds } from '../components/sales/period';
import RefundModal from '../components/sales/RefundModal.vue';
import SalesKpis from '../components/sales/SalesKpis.vue';
import SalesWeek from '../components/sales/SalesWeek.vue';
import { useBusinessDay } from '../components/sales/useBusinessDay';
import VoidSaleModal from '../components/sales/VoidSaleModal.vue';
import { useReceiptsHere } from '../composables/useReceiptsHere';
import { useLocale, useT } from '../composables/useT';
import { mayBegin } from '../lib/approval';
import { amountFilterErrors, formatMoney, type Money, moneyOf, useBusinessMoney } from '../lib/format';
import { refusal } from '../lib/refusal';
import { filterQuery, filtersInUse, hasDateRange, paymentMethodSearch, reversedDates, SALE_STATUSES, TOTAL_ENDS } from '../lib/salesFilters';
import type { SaleListIn, SaleRow } from '../operations/sales';
import { useAddressChoice } from '../../../../base/frontend/lib/address-choice';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useAccess } from '../../../../base/frontend/lib/use-access';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';

const tabs = useAppTabs('sale');

const PERIOD_LABELS: Record<Period, string> = {
  today: 'sale.sales.period.today',
  week: 'sale.sales.period.week',
  month: 'sale.sales.period.month',
  all: 'sale.sales.period.all',
};

const session = useSession();
const canIssue = computed(() => session.can('sale.take_payment'));
const voidAccess = useAccess('sale.void_sale');
const refundAccess = useAccess('sale.refund_sale');
const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
/** «Total» is typed in the business's currency; each row is painted in its own sale's (flow business-currency). */
const business = useBusinessMoney();
const client = useLiveClient();

// ── The period: from the hub's business day; a date range of the filters replaces it ────────────
const day = useBusinessDay();
onMounted(() => void day.read());
/** A period replaces a date range of the filters: a pick takes the range out of the address with it, and the table
 *  lets it go. */
const period = useAddressChoice('period', PERIODS, { alongside: () => ({ date_from: null, date_to: null }) });
// The day may have turned while the screen was open: asked again once the address says the new period, so its answer
// never races the pick.
watch(period, () => void day.read());
/** The table's filters (its funnel), as typed: the total in euros. A filter not in use is absent. */
const filters = ref<DataTableFilters>({});

const bounds = computed<DayBounds>(() => {
  if (!hasDateRange(filters.value)) return periodBounds(period.value, day.today.value);
  const { date_from, date_to } = filterQuery(filters.value, business.value);
  return { ...(date_from ? { date_from } : {}), ...(date_to ? { date_to } : {}) };
});
/** The chip lit: none while a date range of the filters rules. */
const segmentValue = computed(() => (hasDateRange(filters.value) ? undefined : period.value));

function pickPeriod(event: CustomEvent<{ value?: unknown }>): void {
  const value = event.detail.value as Period;
  if (PERIODS.includes(value)) period.value = value;
}

// ── The list: the period and the filters travel with every window (at most 100 rows each) ─────────
const table = useServerTable({
  operation: 'sale.sale.list',
  sort: '-created_at',
  sortForm: 'split',
  maxSearch: 200,
  filters: (): Partial<SaleListIn> => ({ ...filterQuery(filters.value, business.value), ...bounds.value }),
  // Only the filters that really apply narrow the list (an amount it cannot read does not).
  narrowed: () => filtersInUse(filters.value, business.value) > 0,
});
const { data: result, status, error, refresh } = useLiveList('sale.sale.list', () => table.query.value as SaleListIn, () => table.windows.value);

/** The failures that replace the list with a notice: the app is off here, or the person may not look. */
const blocked = computed(() => (error.value?.code === 'app_inactive' || error.value?.code === 'permission_denied' ? error.value.code : null));
/** A filter the server refused (a 422 of the list): said under the filter, the rows stay. */
const refusedFilters = computed(() => error.value?.fields ?? {});
const tableError = computed(() => (status.value === 'error' && !Object.keys(refusedFilters.value).length ? error.value?.message : undefined));
/** Under each filter: what it cannot read (an amount, as every amount filter of the Hub says it: hub#1196) or a
 *  reversed range, else what the server refused. */
const filterErrors = computed<Record<string, string>>(() => ({
  ...refusedFilters.value,
  ...amountFilterErrors(filters.value, TOTAL_ENDS, { t, locale: locale.value, money: business.value }),
  ...(reversedDates(filters.value) ? { date_to: t('sale.sales.filters.dateOrder') } : {}),
}));

// ── Columns ──────────────────────────────────────────────────────────────────────────────────────
const dash = (value: unknown): string => (value === null || value === undefined || value === '' ? '—' : String(value));
const money = (cents: number, of: Money | undefined): string => formatMoney(cents, locale.value, of);

/** «Payment» searches the business's methods on the server: there may be more than a list holds. */
const methodNames = reactive<Record<string, string>>({});
const findPaymentMethods = paymentMethodSearch(client, methodNames);
/** The method the list is filtered by, with its name: what the heading of a download and of a report says. */
function selectedMethod(): { selected?: { value: string; label: string } } {
  const value = filters.value.payment_method_name;
  return value && methodNames[value] ? { selected: { value, label: methodNames[value] } } : {};
}

const columns = computed<DataTableColumn<SaleRow>[]>(() => [
  {
    key: 'created_at',
    label: t('sale.sales.columns.date'),
    sortable: true,
    format: (_, row) => formatDateTime(row.created_at, locale.value, { timeZone: zone.value }),
    // Business days, as the period counts them.
    filter: { type: 'daterange', keys: ['date_from', 'date_to'] },
  },
  { key: 'number', label: t('sale.sales.columns.number'), sortable: true, priority: 5, minWidth: '8rem' },
  { key: 'customer_name', label: t('sale.sales.columns.customer'), sortable: true, priority: 3, minWidth: '8rem', format: dash },
  {
    key: 'payment_method_name',
    label: t('sale.sales.columns.payment'),
    sortable: true,
    priority: 4,
    format: dash,
    // A sale paid with several methods says them all: «Efectivo + Tarjeta» whole.
    minWidth: '9.5rem',
    filter: { type: 'lookup', load: findPaymentMethods, ...selectedMethod() },
  },
  {
    key: 'status',
    label: t('sale.sales.columns.status'),
    sortable: true,
    priority: 2,
    // «Por devolver 12,50 €» whole on its own line under the status.
    minWidth: '8.5rem',
    cell: 'status',
    format: (_, row) => t(`sale.sales.status.${row.status}`),
    filter: { type: 'select', options: SALE_STATUSES.map((value) => ({ value, label: t(`sale.sales.status.${value}`) })) },
  },
  {
    key: 'total',
    label: t('sale.sales.columns.total'),
    sortable: true,
    priority: 1,
    align: 'right',
    minWidth: '6rem',
    format: (_, row) => money(row.total, moneyOf(row)),
    filter: { type: 'range', amount: true, keys: ['total_min', 'total_max'] },
  },
]);


/** A completed sale part of whose money already went back: what is still left to refund. */
const leftToRefund = (row: SaleRow): string | null =>
  row.status === 'completed' && row.refunded_total > 0 && row.refundable_total > 0 ? t('sale.sales.status.leftToRefund', { amount: money(row.refundable_total, moneyOf(row)) }) : null;

// ── Row actions ──────────────────────────────────────────────────────────────────────────────────
/** Void: a completed ticket without any refund — also one of no money, a voucher's session (a full
 * invoice is corrected with a credit note). */
const voidable = (row: SaleRow): boolean => row.status === 'completed' && !row.has_refunds && row.document_type === 'ticket';
/** Refund: a completed sale with money, or a voucher session (SALE-F32), still to give back. */
const refundable = (row: SaleRow): boolean => row.status === 'completed' && (row.refundable_total > 0 || row.sessions_to_return > 0);

const reprinting = shallowRef<string | null>(null);
/** «Reprint» only where this device prints the receipt (PRINTING-F26). */
const receiptsHere = useReceiptsHere();

// «Issue now»: the documents Invoicing could not issue in the write.
const issuing = useCommand('sale.sale.issue_documents');
const issuingId = shallowRef<string | null>(null);

async function issue(row: SaleRow): Promise<void> {
  issuingId.value = row.id;
  try {
    await issuing.run({ sale_id: row.id });
    toastSuccess(t('sale.document.pending.issued'));
  } catch (error) {
    const fallback = t('sale.document.pending.failed');
    toastError(refusal(error, fallback)?.message ?? fallback);
  } finally {
    issuingId.value = null;
  }
}

/** The days of the period above the table, or those of the Date filter in its place. */
const screenFilters = computed<DataTableFilterField[]>(() => [{ key: 'date', type: 'daterange', label: t('sale.sales.columns.date') }]);

const actions = computed<DataTableAction<SaleRow>[]>(() => [
  { id: 'document', label: t('sale.sales.actions.document'), icon: 'receipt-outline' },
  ...(receiptsHere.value
    ? [{ id: 'reprint', label: t('sale.sales.actions.reprint'), icon: 'copy-outline', loading: (row: SaleRow) => reprinting.value === row.id }]
    : []),
  ...(canIssue.value
    ? [
        {
          id: 'issue',
          label: t('sale.sales.actions.issue'),
          icon: 'sync-outline',
          color: 'warning',
          hidden: (row: SaleRow) => !row.documents_pending,
          loading: (row: SaleRow) => issuingId.value === row.id,
        },
      ]
    : []),
  { id: 'void', label: t('sale.sales.actions.void'), icon: 'ban-outline', color: 'danger', hidden: (row: SaleRow) => !voidable(row) },
  { id: 'refund', label: t('sale.sales.actions.refund'), icon: 'lucide:rotate-ccw', color: 'warning', hidden: (row: SaleRow) => !refundable(row) },
]);

/** The sale whose document is open, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record: docRecord, shown: docSale, open: docOpen, show: openDocument } = useRecordWindow<{ id: string }>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('sale.sale.get', { sale_id: id }),
  readError: () => t('sale.document.error'),
});
const voidOpen = shallowRef(false);
const voiding = shallowRef<SaleRow | null>(null);
const refundOpen = shallowRef(false);
const refunding = shallowRef<SaleRow | null>(null);

function onAction({ actionId, row }: { actionId: string; row: SaleRow }): void {
  if (actionId === 'document') openDocument(row);
  else if (actionId === 'reprint' && receiptsHere.value && !reprinting.value) reprinting.value = row.id;
  else if (actionId === 'issue' && canIssue.value && row.documents_pending && !issuingId.value) void issue(row);
  else if (actionId === 'void' && voidable(row)) beginVoid(row);
  else if (actionId === 'refund' && refundable(row)) beginRefund(row);
}

function beginVoid(row: SaleRow): void {
  if (!mayBegin(voidAccess.value, t('sale.void.notAllowed'))) return;
  voiding.value = row;
  voidOpen.value = true;
}

function beginRefund(row: SaleRow): void {
  if (!mayBegin(refundAccess.value, t('sale.refund.notAllowed'))) return;
  refunding.value = row;
  refundOpen.value = true;
}
</script>

<template>
  <AppPage
    :title="$t('sale.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('sale.tabs.label')"
  >
    <h2
      class="sales-page__title"
      data-testid="sales-title"
    >
      {{ $t('sale.sales.title') }}
    </h2>
    <ion-segment
      class="sales-page__range"
      data-testid="sales-range"
      :value="segmentValue"
      :aria-label="$t('sale.sales.period.label')"
      @ion-change="pickPeriod"
    >
      <ion-segment-button
        v-for="value in PERIODS"
        :key="value"
        :value="value"
        :data-testid="`sales-range-${value}`"
      >
        <ion-label>{{ $t(PERIOD_LABELS[value]) }}</ion-label>
      </ion-segment-button>
    </ion-segment>
    <InlineFeedback
      v-if="day.error.value"
      class="sales-page__notice"
      tone="warning"
      data-testid="sales-business-day-error"
    >
      {{ $t('sale.sales.businessDayError') }}
    </InlineFeedback>
    <SalesKpis
      v-if="!blocked"
      :bounds="bounds"
    />
    <SalesWeek v-if="!blocked && segmentValue === 'week'" />
    <ReconnectingNotice
      class="sales-page__notice"
      :status="status"
      testid="sales"
    />
    <InlineFeedback
      v-if="blocked"
      tone="warning"
      :data-testid="blocked === 'app_inactive' ? 'sales-inactive' : 'sales-forbidden'"
      :heading="blocked === 'app_inactive' ? $t('sale.live.appInactive') : $t('sale.live.noPermission')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="table.search.value"
      v-model:filters="filters"
      v-model:record="docRecord"
      testid="sales-table"
      fill
      server-side
      :table="table"
      :screen-filters="screenFilters"
      searchable
      :filter-errors="filterErrors"
      row-clickable
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :page-size-chooser="false"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('sale.sales.entity.one'), many: $t('sale.sales.entity.many') }"
      :loading="status === 'loading'"
      :error="tableError"
      :actions="actions"
      :search-placeholder="$t('sale.sales.search')"
      :labels="{ loading: $t('sale.sales.loading'), loadError: $t('sale.sales.loadError'), retry: $t('sale.live.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @sort-change="table.setSort"
      @row-click="openDocument"
      @action="onAction"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <span class="sales-page__status">
          <span>{{ $t(`sale.sales.status.${row.status}`) }}</span>
          <span
            v-if="leftToRefund(row)"
            class="sales-page__left"
            data-testid="sales-left-to-refund"
          >{{ leftToRefund(row) }}</span>
          <StatusPill
            v-if="row.documents_pending"
            class="sales-page__pending"
            tone="warning"
            size="sm"
            data-testid="sales-documents-pending"
            :label="$t('sale.sales.status.documentsPending')"
          />
        </span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="sales-empty"
          icon="receipt-outline"
          :heading="table.filtered.value ? $t('sale.sales.noMatches') : $t('sale.sales.empty')"
        />
      </template>
    </DataTable>
    <!-- `copy-link` reaches its paper window (`PaperModal`): only here does the document have an address. -->
    <DocumentModal
      v-model:open="docOpen"
      :sale-id="docSale?.id ?? null"
      copy-link
    />
    <ReprintJob
      v-if="reprinting"
      :key="reprinting"
      :sale-id="reprinting"
      @done="reprinting = null"
    />
    <VoidSaleModal
      v-model:open="voidOpen"
      :sale="voiding"
    />
    <RefundModal
      v-model:open="refundOpen"
      :sale="refunding"
    />
  </AppPage>
</template>

<style scoped>
.sales-page__title {
  margin: 0 0 0.75rem;
  font-size: 1.15rem;
}
.sales-page__range {
  margin: 0.25rem 0 0.75rem;
  max-width: 32rem;
}
.sales-page__notice {
  margin-bottom: 0.75rem;
}
/* As wide as its cell, never as its longest word: a word longer than the cell breaks inside the pill. A flex item keeps
   its longest word's width unless its minimum is 0. */
.sales-page__status {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}
.sales-page__pending {
  align-self: flex-start;
  margin-top: 0.2rem;
}
/* «<amount> left to refund», under the status: smaller and muted, never broken across lines. */
.sales-page__left {
  font-size: 0.78em;
  color: var(--ion-color-medium-shade, #5f5f5f);
  white-space: nowrap;
}
</style>
