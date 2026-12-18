<script setup lang="ts">
// Invoicing → Invoices (INVOICE-F16, F19, F03, F08; the old `erp-invoice-list`): the live
// `invoice.invoice.list` in a server-side DataTable — Number, Customer, Total, Status, Date, Type —, the
// last issued first (the old list sat on the internal id), 50 a page, search «Search invoices…» (number,
// customer's name or tax ID) and the filters behind the table's funnel (total, status, date and type on
// their columns, then series and source; an amount it cannot read, or a «to» day before its «from», is
// said under its field and does not filter; so is what the server refused). A row, or «View», opens its invoice. «Mark as paid» only
// on an issued invoice and for whoever may issue; «Rectify» only where it applies and for whoever may
// rectify; «+» opens the sheet of a new invoice. A refused row action is said above the table. Issued, rectified
// and paid invoices come back through the stream by themselves: nothing here refetches. «Download in Excel», for whoever
// sees everyone's invoices, saves what the list keeps (its search and its filters, whatever page it shows). Over the list,
// the strip of what it adds up to, with its search and filters; a figure pressed filters the list by its status.
import {
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  DataTable,
  EmptyState,
  StatusPill,
} from '@erplora/ui/components';
import { AppPage, toastError, useSession } from '@erplora/ui/shell';
import { computed, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import InvoiceListFigures from '../components/InvoiceListFigures.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import RectifyModal from '../components/RectifyModal.vue';
import { useMarkPaid } from '../composables/useMarkPaid';
import { useLocale, useT } from '../composables/useT';
import { amountFilterErrors, formatDate, formatMoney, moneyOf, useBusinessMoney } from '../lib/format';
import { shownStatus, SOURCE_CODES, STATUS_FILTERS, statusTone, TYPE_CODES } from '../lib/invoice';
import { filterQuery, filtersInUse, reversedDates, TOTAL_ENDS } from '../lib/invoiceFilters';
import type { InvoiceListIn, InvoiceRowOut } from '../operations/invoices';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { tablePaging } from '../../../../base/frontend/lib/server-page';
import { useServerTable } from '../../../../base/frontend/lib/server-table';

const tabs = useAppTabs('invoice');

const session = useSession();
const canAdd = computed(() => session.can('invoice.add_invoice'));
const canRectify = computed(() => session.can('invoice.rectify_invoice'));
const router = useRouter();
const t = useT();
const locale = useLocale();

/** The longest series code the server takes (`SERIES_CODE_MAX_LENGTH`). */
const SERIES_MAX = 20;

/** The table's filters (its funnel), as typed: the total in the business's money. A filter not in use is absent. */
const filters = ref<DataTableFilters>({});
const money = useBusinessMoney();
const pageFilters = computed((): Partial<InvoiceListIn> => filterQuery(filters.value, money.value));
const table = useServerTable({
  sort: '-issued_at',
  sortForm: 'split',
  maxSearch: 120,
  filters: () => pageFilters.value,
  // Only the filters that really apply narrow the list (an amount it cannot read does not).
  narrowed: () => filtersInUse(filters.value, money.value) > 0,
});
const { data: result, status, error, refresh } = useLiveList('invoice.invoice.list', () => table.query.value as InvoiceListIn, () => table.windows.value);
table.followResult(result);
const paging = tablePaging(table);
/** What the list keeps whatever its order or its page: its filters and its search, added up over the table. */
const filterParams = computed(() => ({ ...pageFilters.value, search: table.query.value.search }));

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
  { key: 'number', label: t('invoice.list.columns.number'), sortable: true },
  { key: 'customer_name', label: t('invoice.list.columns.customer'), sortable: true, priority: 3, format: dash, minWidth: '12rem' },
  {
    key: 'total_amount',
    label: t('invoice.list.columns.total'),
    sortable: true,
    priority: 1,
    align: 'right',
    minWidth: '6.5rem',
    format: (_, row) => formatMoney(row.total_amount, locale.value, moneyOf(row)),
    filter: { type: 'range', amount: true, keys: ['total_amount_from', 'total_amount_to'] },
  },
  {
    key: 'status',
    label: t('invoice.list.columns.status'),
    sortable: true,
    priority: 2,
    cell: 'status',
    minWidth: '7rem',
    format: (_, row) => t(`invoice.status.${shownStatus(row)}`),
    filter: { type: 'select', options: STATUS_FILTERS.map((code) => ({ value: code, label: t(`invoice.status.${code}`) })) },
  },
  {
    key: 'issue_date',
    label: t('invoice.list.columns.date'),
    sortable: true,
    priority: 4,
    minWidth: '6rem',
    format: (_, row) => formatDate(row.issue_date, locale.value),
    filter: { type: 'daterange', keys: ['issue_date_from', 'issue_date_to'] },
  },
  {
    key: 'invoice_type',
    label: t('invoice.list.columns.type'),
    sortable: true,
    priority: 5,
    minWidth: '7rem',
    format: (_, row) => t(`invoice.types.${row.invoice_type}`),
    filter: { type: 'select', options: TYPE_CODES.map((code) => ({ value: code, label: t(`invoice.typeNames.${code}`) })) },
  },
]);

/** The filters with no column of their own, after the columns' (Total, Status, Date, Type). */
const filterFields = computed<DataTableFilterField[]>(() => [
  { type: 'text', key: 'series_code', label: t('invoice.filters.series'), maxlength: SERIES_MAX },
  { type: 'select', key: 'source_type', label: t('invoice.filters.source'), options: SOURCE_CODES.map((code) => ({ value: code, label: t(`invoice.sources.${code}`) })) },
]);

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

/** A figure of the strip pressed: the list shows that status, or every status. */
function pickStatus(status: 'pending' | 'overdue' | undefined): void {
  const next = { ...filters.value };
  delete next.status;
  filters.value = status ? { ...next, status } : next;
}

const rectifyOpen = shallowRef(false);
const rectifying = shallowRef<InvoiceRowOut | null>(null);

function open(row: InvoiceRowOut): void {
  void router.push(`/invoice/invoices/${row.id}`);
}

async function markPaid(row: InvoiceRowOut): Promise<void> {
  if (!(await paid.mark(row)) && paid.refused.value) toastError(paid.refused.value);
}

function onAction({ actionId, row }: { actionId: string; row: InvoiceRowOut }): void {
  if (actionId === 'view') open(row);
  else if (actionId === 'paid' && canAdd.value && row.can_mark_paid) void markPaid(row);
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
    <InvoiceListFigures
      v-if="!blocked"
      :params="filterParams"
      @pick="pickStatus"
    />
    <DataTable
      v-if="!blocked"
      v-bind="paging"
      v-model:search="table.search.value"
      v-model:filters="filters"
      server-side
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :loading="status === 'loading'"
      testid="invoice-list"
      fill
      :list-query="{ operation: 'invoice.invoice.list', params: { ...table.query.value } }"
      searchable
      :filter-fields="filterFields"
      :filter-errors="filterErrors"
      row-clickable
      :entity-label="{ one: $t('invoice.list.entity.one'), many: $t('invoice.list.entity.many') }"
      :error="tableError"
      :addable="canAdd"
      :actions="actions"
      :search-placeholder="$t('invoice.list.search')"
      :labels="{ add: $t('invoice.list.add'), loading: $t('invoice.list.loading'), loadError: $t('invoice.list.loadError'), retry: $t('invoice.live.retry') }"
      :columns="columns"
      route-query
      @row-click="open"
      @action="onAction"
      @add="router.push('/invoice/invoices/new')"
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
      <template #empty>
        <EmptyState
          data-testid="invoice-list-empty"
          icon="receipt-outline"
          :heading="table.filtered.value ? $t('invoice.list.noResults') : $t('invoice.list.empty')"
          :message="table.filtered.value ? $t('invoice.list.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <RectifyModal
      v-if="canRectify"
      v-model:open="rectifyOpen"
      :invoice="rectifying"
    />
  </AppPage>
</template>
