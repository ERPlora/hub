<script setup lang="ts">
// VeriFactu → Records (VERIFACTU-F16, F18; the old `erp-verifactu-records`): the live `verifactu.record.list` in a
// server-side DataTable — Invoice, Seq, Date, Type (Registration / Cancellation), F., Issuer, Total, Environment and
// Status (a coloured pill) —, the last sealed first, 50 a page, search «Search invoice or tax ID…» and the
// filters behind the table's funnel (Date, Type, Total, Environment and Status on their columns, then the
// invoice type and the correction; the total typed in the business's money and read as every amount filter of the
// Hub reads it). Beside its status, a registration the AEAT rejected (or
// accepted with errors) says «Pending correction», or «Corrected» linking to the record that corrects it
// (VERIFACTU-F24, hub#857). A row, or «View», opens its record;
// «Verify at the AEAT» opens the QR's link of the AEAT in a new tab (in the installed app, the system browser).
// New, sent and answered records come back through the stream by themselves.
import {
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  DataTable,
  EmptyState,
  StatusPill,
} from '@erplora/ui/components';
import { AppPage, openExternalLink } from '@erplora/ui/shell';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import { useServerTable } from '../composables/useServerTable';
import { useLocale, useT } from '../composables/useT';
import { backwardsDays, filterParams, filtersInUse, TOTAL_ENDS } from '../lib/filters';
import { amountFilterErrors, formatDate, formatMoney, useBusinessMoney } from '../lib/format';
import { ENVIRONMENTS, environmentTone, INVOICE_TYPES, RECORD_TYPES, STATUSES, statusTone } from '../lib/record';
import type { RecordListIn, RecordRowOut } from '../../../../frontend/generated/operation-types/verifactu';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('verifactu');

const router = useRouter();
const t = useT();
const locale = useLocale();

/** The table's filters (its funnel), as typed: the total in the business's money. A filter not in use is absent. */
const filters = ref<DataTableFilters>({});
const money = useBusinessMoney();
const table = useServerTable('verifactu.record.list', {
  sort: 'created_at',
  dir: 'desc',
  maxSearch: 120,
  filters: (): Partial<RecordListIn> => filterParams(filters.value, money.value),
  // Only the filters that really apply narrow the list (a total it cannot read does not).
  narrowed: () => filtersInUse(filters.value, money.value) > 0,
});
const { data: result, status, pending, error, refresh } = table;

const blocked = computed(() => blockingError(error.value));
/** What the server refused (a 422 of the list), a total it cannot read (said as every amount filter of the Hub says
 *  it) and a day «until» before its «from», under each filter: the rows stay. */
const filterErrors = computed<Record<string, string>>(() => ({
  ...(error.value?.fields ?? {}),
  ...amountFilterErrors(filters.value, TOTAL_ENDS, { t, locale: locale.value, money: money.value }),
  ...Object.fromEntries(backwardsDays(filters.value).map((name) => [name, t('verifactu.filters.dateOrder')])),
}));
const tableError = computed(() => (readFailed(status.value, error.value, result.value !== undefined) && !Object.keys(error.value?.fields ?? {}).length ? error.value?.message : undefined));
const options = (codes: readonly string[], label: (code: string) => string) => codes.map((value) => ({ value, label: label(value) }));
const recordType = (code: string): string => t(`verifactu.recordType.${code}`);

const columns = computed<DataTableColumn<RecordRowOut>[]>(() => [
  { key: 'invoice_number', label: t('verifactu.records.columns.invoice'), sortable: true },
  { key: 'sequence', label: t('verifactu.records.columns.seq'), sortable: true, priority: 7, minWidth: '3.5rem' },
  {
    key: 'issue_date',
    label: t('verifactu.records.columns.date'),
    sortable: true,
    priority: 3,
    minWidth: '7rem',
    format: (_, row) => formatDate(row.issue_date, locale.value),
    filter: { type: 'daterange', keys: ['issue_date_from', 'issue_date_to'] },
  },
  { key: 'record_type', label: t('verifactu.records.columns.type'), priority: 4, minWidth: '6rem', format: (_, row) => recordType(row.record_type), filter: { type: 'select', options: options(RECORD_TYPES, recordType) } },
  { key: 'invoice_type', label: t('verifactu.records.columns.invoiceType'), sortable: true, priority: 8, minWidth: '3rem', format: (_, row) => row.invoice_type || '—' },
  { key: 'issuer_name', label: t('verifactu.records.columns.issuer'), sortable: true, priority: 6, minWidth: '8rem' },
  {
    key: 'total_amount',
    label: t('verifactu.records.columns.total'),
    sortable: true,
    align: 'right',
    priority: 2,
    minWidth: '6rem',
    format: (_, row) => formatMoney(row.total_amount, locale.value),
    filter: { type: 'range', amount: true, keys: [...TOTAL_ENDS] },
  },
  {
    key: 'environment',
    label: t('verifactu.records.columns.environment'),
    sortable: true,
    cell: 'environment',
    priority: 5,
    minWidth: '7rem',
    format: (_, row) => t(`verifactu.env.${row.environment}`),
    filter: { type: 'select', options: options(ENVIRONMENTS, (code) => t(`verifactu.env.${code}`)) },
  },
  {
    key: 'status',
    label: t('verifactu.records.columns.status'),
    sortable: true,
    cell: 'status',
    priority: 1,
    minWidth: '7rem',
    format: (_, row) => t(`verifactu.status.${row.status}`),
    filter: { type: 'select', options: options(STATUSES, (code) => t(`verifactu.status.${code}`)) },
  },
]);

/** The invoice type filters apart: its column is «F.», too short to name a filter. Its codes are the AEAT's. The
 *  correction too: it is not a column, it is said beside the status. */
const filterFields = computed<DataTableFilterField[]>(() => [
  { type: 'select', key: 'invoice_type', label: t('verifactu.filters.invoiceType'), options: options(INVOICE_TYPES, (code) => code) },
  {
    type: 'select',
    key: 'correction_status',
    label: t('verifactu.filters.correction'),
    options: [
      { value: 'pending', label: t('verifactu.filters.correctionPending') },
      { value: 'corrected', label: t('verifactu.filters.correctionCorrected') },
    ],
  },
]);

const actions = computed<DataTableAction<RecordRowOut>[]>(() => [
  { id: 'view', label: t('verifactu.records.actions.view'), icon: 'lucide:eye', pinned: true },
  { id: 'verify', label: t('verifactu.records.actions.verify'), icon: 'ion:qr-code-outline' },
]);

function open(row: RecordRowOut): void {
  void router.push(`/verifactu/records/${row.id}`);
}

/**
 * «Verify at the AEAT» of a row: the QR's link, clicked as a link is. A browser opens it in a new tab by itself; the
 * installed app opens nothing on `_blank`, so `openExternalLink` hands it to the system browser.
 */
function verify(url: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.addEventListener('click', (event) => openExternalLink(url, event));
  document.body.append(link);
  link.click();
  link.remove();
}

function onAction({ actionId, row }: { actionId: string; row: RecordRowOut }): void {
  if (actionId === 'view') open(row);
  else if (actionId === 'verify') verify(row.qr_url);
}
</script>

<template>
  <AppPage
    :title="$t('verifactu.records.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('verifactu.tabs.label')"
  >
    <PageNotices
      testid="verifactu-records"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:filters="filters"
      testid="verifactu-records"
      fill
      server-side
      :table="{ listQuery: computed(() => ({ operation: 'verifactu.record.list', params: table.query.value })) }"
      searchable
      :filter-fields="filterFields"
      :filter-errors="filterErrors"
      row-clickable
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('verifactu.records.entity.one'), many: $t('verifactu.records.entity.many') }"
      :loading="pending"
      :error="tableError"
      :actions="actions"
      :search-placeholder="$t('verifactu.records.search')"
      :labels="{ loading: $t('verifactu.records.loading'), loadError: $t('verifactu.records.loadError'), retry: $t('verifactu.live.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="open"
      @action="onAction"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <!-- The status and, by a rejection, its correction are the cell's own things: the cell puts them side by side
             or one under the other; the space keeps them apart where they flow as text (under the opened row). -->
        <StatusPill
          size="sm"
          :tone="statusTone(row.status)"
          :label="$t(`verifactu.status.${row.status}`)"
          data-testid="verifactu-records-status"
        />
        <template v-if="row.correction_status === 'corrected' && row.corrected_by_id">
          {{ ' ' }}
          <!-- The link keeps its click and its keys: the row it sits in opens the rejected record on Enter and Space
               (hub#865). As tall as its pill (`ion-display-inline-flex`): a plain inline box would drop it below. -->
          <router-link
            v-slot="{ href, navigate }"
            custom
            :to="`/verifactu/records/${row.corrected_by_id}`"
          >
            <a
              class="ion-display-inline-flex"
              :href="href"
              :aria-label="$t('verifactu.records.correction.correctedLink')"
              data-testid="verifactu-records-correction-corrected"
              @click.stop="navigate"
              @keydown.enter.stop
              @keydown.space.prevent.stop="navigate()"
            >
              <StatusPill
                size="sm"
                tone="success"
                :label="$t('verifactu.records.correction.corrected')"
              />
            </a>
          </router-link>
        </template>
        <template v-else-if="row.correction_status === 'pending'">
          {{ ' ' }}
          <StatusPill
            size="sm"
            tone="warning"
            :label="$t('verifactu.records.correction.pending')"
            data-testid="verifactu-records-correction-pending"
          />
        </template>
      </template>
      <template #environment="{ row }">
        <StatusPill
          size="sm"
          :tone="environmentTone(row.environment)"
          :label="$t(`verifactu.env.${row.environment}`)"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="verifactu-records-empty"
          icon="list-outline"
          :heading="table.filtered.value ? $t('verifactu.records.noResults') : $t('verifactu.records.empty')"
          :message="table.filtered.value ? $t('verifactu.records.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
  </AppPage>
</template>

