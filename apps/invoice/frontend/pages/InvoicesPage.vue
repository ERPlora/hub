<script setup lang="ts">
// Invoicing → Invoices (INVOICE-F16, F19, F03, F08; the old `erp-invoice-list`): the live
// `invoice.invoice.list` in a server-side DataTable — Number, Customer, Total, Status, Date, Type —, the
// last issued first (the old list sat on the internal id), 50 a page, search «Search invoices…» (number,
// customer's name or tax ID) and the filters behind the table's funnel (total, status, date and type on
// their columns, then series and source; an amount it cannot read, or a «to» day before its «from», is
// said under its field and does not filter; so is what the server refused); table or
// cards (on a phone, cards titled by the number). A row, or «View», opens its invoice. «Mark as paid» only
// on an issued invoice and for whoever may issue; «Rectify» only where it applies and for whoever may
// rectify; «+» opens «New manual invoice». A refused row action is said above the table. Issued, rectified
// and paid invoices come back through the stream by themselves: nothing here refetches. «Download in Excel», for whoever
// sees everyone's invoices, saves what the list keeps (its search and its filters, whatever page it shows).
import {
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  DataTable,
  EmptyState,
  InlineFeedback,
  StatusPill,
} from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import InvoiceCreateModal from '../components/InvoiceCreateModal.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import RectifyModal from '../components/RectifyModal.vue';
import { useMarkPaid } from '../composables/useMarkPaid';
import { useServerTable } from '../composables/useServerTable';
import { useLocale, useT } from '../composables/useT';
import { amountFilterErrors, formatDate, formatMoney, moneyOf, useBusinessMoney } from '../lib/format';
import { shownStatus, SOURCE_CODES, STATUS_FILTERS, statusTone, TYPE_CODES } from '../lib/invoice';
import { filterQuery, filtersInUse, reversedDates, TOTAL_ENDS } from '../lib/invoiceFilters';
import type { InvoiceListIn, InvoiceRowOut } from '../operations/invoices';
import ExportButton from '../../../../base/frontend/components/ExportButton.vue';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { base64ToBlob } from '../../../../base/frontend/lib/data';

const tabs = useAppTabs('invoice');

const session = useSession();
const canAdd = computed(() => session.can('invoice.add_invoice'));
const canRectify = computed(() => session.can('invoice.rectify_invoice'));
const canExport = computed(() => session.can('invoice.view_all_invoices'));
const router = useRouter();
const client = useLiveClient();
const t = useT();
const locale = useLocale();

/** The longest series code the server takes (`SERIES_CODE_MAX_LENGTH`). */
const SERIES_MAX = 20;

/** The table's filters (its funnel), as typed: the total in the business's money. A filter not in use is absent. */
const filters = ref<DataTableFilters>({});
const money = useBusinessMoney();
const table = useServerTable('invoice.invoice.list', {
  sort: 'issued_at',
  dir: 'desc',
  maxSearch: 120,
  filters: (): Partial<InvoiceListIn> => filterQuery(filters.value, money.value),
  // Only the filters that really apply narrow the list (an amount it cannot read does not).
  narrowed: () => filtersInUse(filters.value, money.value) > 0,
});
const { data: result, status, error, refresh } = table;

const blocked = computed(() => blockingError(error.value));
/** A filter the server refused (a 422 of the list): said under the filter, the rows stay. */
const refusedFilters = computed(() => error.value?.fields ?? {});
const tableError = computed(() => (status.value === 'error' && !Object.keys(refusedFilters.value).length ? error.value?.message : undefined));
/** Under each filter: what it cannot read (an amount, as every amount filter of the Hub says it: hub#1196) or a
 *  reversed range, else what the server refused. */
const filterErrors = computed<Record<string, string>>(() => ({
  ...refusedFilters.value,
  ...amountFilterErrors(filters.value, TOTAL_ENDS, { t, locale: locale.value, money: money.value }),
  ...(reversedDates(filters.value) ? { issue_date_to: t('invoice.filters.dateOrder') } : {}),
}));

const dash = (value: unknown): string => (value === null || value === undefined || value === '' ? '—' : String(value));

const columns = computed<DataTableColumn<InvoiceRowOut>[]>(() => [
  { key: 'number', label: t('invoice.list.columns.number'), sortable: true, priority: 'high', width: 'minmax(9rem, 11rem)' },
  { key: 'customer_name', label: t('invoice.list.columns.customer'), sortable: true, format: dash, width: 'minmax(10rem, 1fr)' },
  {
    key: 'total_amount',
    label: t('invoice.list.columns.total'),
    sortable: true,
    align: 'right',
    width: 'minmax(7rem, 8rem)',
    format: (_, row) => formatMoney(row.total_amount, locale.value, moneyOf(row)),
    filter: { type: 'range', amount: true, keys: ['total_amount_from', 'total_amount_to'] },
  },
  {
    key: 'status',
    label: t('invoice.list.columns.status'),
    sortable: true,
    cell: 'status',
    width: 'minmax(7rem, 9rem)',
    format: (_, row) => t(`invoice.status.${shownStatus(row)}`),
    filter: { type: 'select', options: STATUS_FILTERS.map((code) => ({ value: code, label: t(`invoice.status.${code}`) })) },
  },
  {
    key: 'issue_date',
    label: t('invoice.list.columns.date'),
    sortable: true,
    width: 'minmax(7rem, 9rem)',
    format: (_, row) => formatDate(row.issue_date, locale.value),
    filter: { type: 'daterange', keys: ['issue_date_from', 'issue_date_to'] },
  },
  {
    key: 'invoice_type',
    label: t('invoice.list.columns.type'),
    sortable: true,
    priority: 'low',
    width: 'minmax(6rem, 8rem)',
    format: (_, row) => t(`invoice.types.${row.invoice_type}`),
    filter: { type: 'select', options: TYPE_CODES.map((code) => ({ value: code, label: t(`invoice.typeNames.${code}`) })) },
  },
]);

/** The filters with no column of their own, after the columns' (Total, Status, Date, Type). */
const filterFields = computed<DataTableFilterField[]>(() => [
  { type: 'text', key: 'series_code', label: t('invoice.filters.series'), maxlength: SERIES_MAX },
  { type: 'select', key: 'source_type', label: t('invoice.filters.source'), options: SOURCE_CODES.map((code) => ({ value: code, label: t(`invoice.sources.${code}`) })) },
]);

/** The Excel of what the list keeps, as the server writes it. */
async function exportFile(): Promise<{ filename: string; blob: Blob }> {
  const file = await client.api.call('invoice.invoice.export', table.filterParams.value);
  return { filename: file.filename, blob: base64ToBlob(file.content_base64, file.content_type) };
}

const paid = useMarkPaid();

const actions = computed<DataTableAction<InvoiceRowOut>[]>(() => [
  { id: 'view', label: t('invoice.list.actions.view'), icon: 'lucide:eye', pinned: true },
  ...(canAdd.value
    ? [
        {
          id: 'paid',
          label: t('invoice.list.actions.markPaid'),
          icon: 'ion:checkmark-circle-outline',
          color: 'success',
          hidden: (row: InvoiceRowOut) => !row.can_mark_paid,
          loading: (row: InvoiceRowOut) => paid.pending.value === row.id,
        },
      ]
    : []),
  ...(canRectify.value
    ? [{ id: 'rectify', label: t('invoice.list.actions.rectify'), icon: 'ion:arrow-undo-outline', color: 'danger', hidden: (row: InvoiceRowOut) => !row.can_rectify }]
    : []),
]);

const creating = shallowRef(false);
const rectifyOpen = shallowRef(false);
const rectifying = shallowRef<InvoiceRowOut | null>(null);

function open(row: InvoiceRowOut): void {
  void router.push(`/invoice/invoices/${row.id}`);
}

function onAction({ actionId, row }: { actionId: string; row: InvoiceRowOut }): void {
  if (actionId === 'view') open(row);
  else if (actionId === 'paid' && canAdd.value && row.can_mark_paid) void paid.mark(row);
  else if (actionId === 'rectify' && canRectify.value && row.can_rectify) {
    rectifying.value = row;
    rectifyOpen.value = true;
  }
}
</script>

<template>
  <AppPage
    :title="$t('invoice.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('invoice.tabs.label')"
  >
    <PageNotices
      testid="invoice-list"
      :status="status"
      :error="error"
    />
    <InlineFeedback
      v-if="paid.refused.value"
      class="invoice-list__notice"
      tone="danger"
      data-testid="invoice-action-error"
    >
      {{ paid.refused.value }}
    </InlineFeedback>
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:filters="filters"
      testid="invoice-list"
      fill
      server-side
      searchable
      filterable
      :filter-fields="filterFields"
      :filter-errors="filterErrors"
      row-clickable
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :views="['table', 'cards']"
      :card-title="(row: InvoiceRowOut) => row.number"
      :card-icon="() => 'receipt-outline'"
      :entity-label="{ one: $t('invoice.list.entity.one'), many: $t('invoice.list.entity.many') }"
      :loading="status === 'loading'"
      :error="tableError"
      :addable="canAdd"
      :actions="actions"
      :search-placeholder="$t('invoice.list.search')"
      :labels="{ add: $t('invoice.list.add'), loading: $t('invoice.list.loading'), loadError: $t('invoice.list.loadError'), retry: $t('invoice.live.retry') }"
      :columns="columns"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="open"
      @action="onAction"
      @add="creating = true"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="statusTone(shownStatus(row))"
          :label="$t(`invoice.status.${shownStatus(row)}`)"
          data-testid="invoice-list-status"
        />
      </template>
      <template
        v-if="canExport"
        #toolbar
      >
        <ExportButton
          testid="invoice-export"
          :label="$t('invoice.list.export.button')"
          :pending-label="$t('invoice.list.export.pending')"
          :failed="(reason: string) => $t('invoice.list.export.failed', { reason })"
          :load="exportFile"
          :disabled="!result?.total"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="invoice-list-empty"
          icon="receipt-outline"
          :heading="table.filtered.value ? $t('invoice.list.noResults') : $t('invoice.list.empty')"
          :message="table.filtered.value ? $t('invoice.list.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <InvoiceCreateModal
      v-if="canAdd"
      v-model:open="creating"
    />
    <RectifyModal
      v-if="canRectify"
      v-model:open="rectifyOpen"
      :invoice="rectifying"
    />
  </AppPage>
</template>

<style scoped>
.invoice-list__notice {
  margin-bottom: 0.75rem;
}
</style>
