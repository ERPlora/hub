<script setup lang="ts">
// Invoicing → Quotes (INVOICE-F31, F28, F32): the live `invoice.quote.list` in a server-side DataTable — Number,
// Customer, Total, Status (a pending quote past its validity says «Expired»), Date, Valid until —, the newest first,
// 50 a page, search «Search quotes…» (number or customer) and the status and date filters on their columns.
// A row, or «View», opens its quote's sheet, where it is changed, accepted or rejected. «+», for whoever makes
// quotes, opens the sheet of a new one; the numbering button, for whoever keeps the numbering, opens «Quote numbering».
// New and answered quotes come back through the stream by themselves.
import {
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  DataTable,
  EmptyState,
  StatusPill,
} from '@erplora/ui/components';
import { AppPage, HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { tablePaging } from '../../../../base/frontend/lib/server-page';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import QuoteNumberingModal from '../components/QuoteNumberingModal.vue';
import { useLocale, useT } from '../composables/useT';
import { formatDate, formatMoney, moneyOf } from '../lib/format';
import { QUOTE_STATUS_FILTERS, quoteFilterQuery, quoteStatus, quoteTone } from '../lib/quote';
import type { QuoteListIn, QuoteRowOut } from '../operations/quotes';

const tabs = useAppTabs('invoice');
const session = useSession();
const canAdd = computed(() => session.can('invoice.add_quote'));
const canNumber = computed(() => session.can('invoice.manage_series'));
const router = useRouter();
const t = useT();
const locale = useLocale();

const filters = ref<DataTableFilters>({});
const table = useServerTable({
  sort: '-date',
  sortForm: 'split',
  maxSearch: 120,
  filters: () => quoteFilterQuery(filters.value),
  narrowed: () => Object.keys(quoteFilterQuery(filters.value)).length > 0,
});
const { data: result, status, error, refresh } = useLiveList('invoice.quote.list', () => table.query.value as QuoteListIn, () => table.windows.value);
table.followResult(result);
const paging = tablePaging(table);

const blocked = computed(() => blockingError(error.value));
const tableError = computed(() => (status.value === 'error' ? error.value?.message : undefined));

const columns = computed<DataTableColumn<QuoteRowOut>[]>(() => [
  { key: 'number', label: t('invoice.quotes.list.columns.number'), sortable: true },
  { key: 'customer_name', label: t('invoice.quotes.list.columns.customer'), sortable: true, priority: 3, minWidth: '12rem' },
  {
    key: 'total_amount',
    label: t('invoice.quotes.list.columns.total'),
    sortable: true,
    priority: 1,
    align: 'right',
    minWidth: '6.25rem',
    format: (_, row) => formatMoney(row.total_amount, locale.value, moneyOf(row)),
  },
  {
    key: 'status',
    label: t('invoice.quotes.list.columns.status'),
    sortable: true,
    priority: 2,
    cell: 'status',
    exportKey: 'shown_status',
    minWidth: '7rem',
    format: (_, row) => t(`invoice.quotes.status.${quoteStatus(row)}`),
    filter: { type: 'select', options: QUOTE_STATUS_FILTERS.map((code) => ({ value: code, label: t(`invoice.quotes.status.${code}`) })) },
  },
  {
    key: 'date',
    label: t('invoice.quotes.list.columns.date'),
    sortable: true,
    priority: 4,
    minWidth: '6rem',
    format: (_, row) => formatDate(row.date, locale.value),
    filter: { type: 'daterange', keys: ['date_from', 'date_to'] },
  },
  {
    key: 'valid_until',
    label: t('invoice.quotes.list.columns.validUntil'),
    sortable: true,
    priority: 5,
    minWidth: '8rem',
    format: (_, row) => formatDate(row.valid_until, locale.value),
  },
]);

const actions = computed<DataTableAction<QuoteRowOut>[]>(() => [
  { id: 'view', label: t('invoice.quotes.list.view'), icon: 'lucide:eye', pinned: true },
]);

const numbering = shallowRef(false);

function open(row: QuoteRowOut): void {
  void router.push(`/invoice/quotes/${row.id}`);
}

function onAction({ actionId, row }: { actionId: string; row: QuoteRowOut }): void {
  if (actionId === 'view') open(row);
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
      testid="quote-list"
      :status="status"
      :error="error"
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
      testid="quote-list"
      fill
      :list-query="{ operation: 'invoice.quote.list', params: { ...table.query.value } }"
      searchable
      row-clickable
      :entity-label="{ one: $t('invoice.quotes.list.entity.one'), many: $t('invoice.quotes.list.entity.many') }"
      :error="tableError"
      :addable="canAdd"
      :actions="actions"
      :search-placeholder="$t('invoice.quotes.list.search')"
      :labels="{ add: $t('invoice.quotes.list.add'), loading: $t('invoice.quotes.list.loading'), loadError: $t('invoice.quotes.list.loadError'), retry: $t('invoice.live.retry') }"
      :columns="columns"
      route-query
      @row-click="open"
      @action="onAction"
      @add="router.push('/invoice/quotes/new')"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="quoteTone(quoteStatus(row))"
          :label="$t(`invoice.quotes.status.${quoteStatus(row)}`)"
          data-testid="quote-list-status"
        />
      </template>
      <template
        v-if="canNumber"
        #toolbar
      >
        <ion-button
          fill="outline"
          data-testid="quote-numbering-open"
          :aria-label="$t('invoice.quotes.numbering.title')"
          :title="$t('invoice.quotes.numbering.title')"
          @click="numbering = true"
        >
          <HubIcon
            slot="icon-only"
            name="ion:settings-outline"
          />
        </ion-button>
      </template>
      <template #empty>
        <EmptyState
          data-testid="quote-list-empty"
          icon="pricetag-outline"
          :heading="table.filtered.value ? $t('invoice.list.noResults') : $t('invoice.quotes.list.empty')"
          :message="table.filtered.value ? $t('invoice.list.noResultsMessage') : $t('invoice.quotes.list.emptyMessage')"
        />
      </template>
    </DataTable>
    <QuoteNumberingModal
      v-if="canNumber"
      v-model:open="numbering"
    />
  </AppPage>
</template>
