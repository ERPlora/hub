<script setup lang="ts">
// Invoicing → Quotes (INVOICE-F31, F28, F32): the live `invoice.quote.list` in a server-side DataTable — Number,
// Customer, Total, Status (a pending quote past its validity says «Expired»), Date, Valid until —, the newest first,
// 50 a page, search «Search quotes…» (number or customer) and the status and date filters on their columns; table or
// cards. A row, or «View», opens its quote, where it is changed, accepted or rejected. «+», for whoever makes quotes,
// opens «New quote»; the numbering button, for whoever keeps the numbering, opens «Quote numbering». New and answered
// quotes come back through the stream by themselves.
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
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import QuoteFormModal from '../components/QuoteFormModal.vue';
import QuoteNumberingModal from '../components/QuoteNumberingModal.vue';
import { useServerTable } from '../composables/useServerTable';
import { useLocale, useT } from '../composables/useT';
import { formatDate, formatMoney, moneyOf } from '../lib/format';
import { QUOTE_STATUS_FILTERS, quoteFilterQuery, quoteStatus, quoteTone } from '../lib/quote';
import type { QuoteRowOut } from '../operations/quotes';

const tabs = useAppTabs('invoice');
const session = useSession();
const canAdd = computed(() => session.can('invoice.add_quote'));
const canNumber = computed(() => session.can('invoice.manage_series'));
const router = useRouter();
const t = useT();
const locale = useLocale();

const filters = ref<DataTableFilters>({});
const table = useServerTable('invoice.quote.list', {
  sort: 'date',
  dir: 'desc',
  maxSearch: 120,
  filters: () => quoteFilterQuery(filters.value),
  narrowed: () => Object.keys(quoteFilterQuery(filters.value)).length > 0,
});
const { data: result, status, error, refresh } = table;

const blocked = computed(() => blockingError(error.value));
const tableError = computed(() => (status.value === 'error' ? error.value?.message : undefined));

const columns = computed<DataTableColumn<QuoteRowOut>[]>(() => [
  { key: 'number', label: t('invoice.quotes.list.columns.number'), sortable: true, priority: 'high', width: 'minmax(9rem, 11rem)' },
  { key: 'customer_name', label: t('invoice.quotes.list.columns.customer'), sortable: true, width: 'minmax(10rem, 1fr)' },
  {
    key: 'total_amount',
    label: t('invoice.quotes.list.columns.total'),
    sortable: true,
    align: 'right',
    width: 'minmax(7rem, 8rem)',
    format: (_, row) => formatMoney(row.total_amount, locale.value, moneyOf(row)),
  },
  {
    key: 'status',
    label: t('invoice.quotes.list.columns.status'),
    sortable: true,
    cell: 'status',
    width: 'minmax(7rem, 9rem)',
    format: (_, row) => t(`invoice.quotes.status.${quoteStatus(row)}`),
    filter: { type: 'select', options: QUOTE_STATUS_FILTERS.map((code) => ({ value: code, label: t(`invoice.quotes.status.${code}`) })) },
  },
  {
    key: 'date',
    label: t('invoice.quotes.list.columns.date'),
    sortable: true,
    width: 'minmax(7rem, 9rem)',
    format: (_, row) => formatDate(row.date, locale.value),
    filter: { type: 'daterange', keys: ['date_from', 'date_to'] },
  },
  {
    key: 'valid_until',
    label: t('invoice.quotes.list.columns.validUntil'),
    sortable: true,
    priority: 'low',
    width: 'minmax(7rem, 9rem)',
    format: (_, row) => formatDate(row.valid_until, locale.value),
  },
]);

const actions = computed<DataTableAction<QuoteRowOut>[]>(() => [
  { id: 'view', label: t('invoice.quotes.list.view'), icon: 'lucide:eye', pinned: true },
]);

const creating = shallowRef(false);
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
      v-model:search="table.search.value"
      v-model:filters="filters"
      testid="quote-list"
      fill
      server-side
      searchable
      filterable
      row-clickable
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :views="['table', 'cards']"
      :card-title="(row: QuoteRowOut) => row.number"
      :card-icon="() => 'pricetag-outline'"
      :entity-label="{ one: $t('invoice.quotes.list.entity.one'), many: $t('invoice.quotes.list.entity.many') }"
      :loading="status === 'loading'"
      :error="tableError"
      :addable="canAdd"
      :actions="actions"
      :search-placeholder="$t('invoice.quotes.list.search')"
      :labels="{ add: $t('invoice.quotes.list.add'), loading: $t('invoice.quotes.list.loading'), loadError: $t('invoice.quotes.list.loadError'), retry: $t('invoice.live.retry') }"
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
    <QuoteFormModal
      v-if="canAdd"
      v-model:open="creating"
    />
    <QuoteNumberingModal
      v-if="canNumber"
      v-model:open="numbering"
    />
  </AppPage>
</template>
