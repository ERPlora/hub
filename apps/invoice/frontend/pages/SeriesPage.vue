<script setup lang="ts">
// Invoicing → Series (INVOICE-F12, F13; the old `erp-invoice-settings`): the intro, then the live
// `invoice.series.list` in a server-side DataTable — Code («FACT · 2026», with its year), Name, Type, Prefix, Format
// (empty reads PREFIX-YYYY-NNNNNN), Current no., Active and Default —, this year's first, search «Search code, name…».
// «+» opens «New numbering series» and «Edit»
// (or the row) «Edit series <code>», for whoever keeps the series; anyone else only looks. A new series
// starts on the business's year (`invoice.numbering.status`). Changes come back through the stream.
import { type DataTableAction, type DataTableColumn, DataTable, EmptyState } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, shallowRef } from 'vue';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import SeriesFormModal from '../components/SeriesFormModal.vue';
import { useServerTable } from '../composables/useServerTable';
import { useT } from '../composables/useT';
import { TYPE_CODES } from '../lib/invoice';
import type { SeriesOut } from '../operations/series';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

const tabs = useAppTabs('invoice');

const session = useSession();
const canManage = computed(() => session.can('invoice.manage_series'));
const t = useT();

const table = useServerTable('invoice.series.list', { sort: 'year', dir: 'desc', maxSearch: 120 });
const { data: result, status, error, refresh } = table;
const numbering = useLive('invoice.numbering.status', () => ({}));

const blocked = computed(() => blockingError(error.value));
const tableError = computed(() => (status.value === 'error' ? error.value?.message : undefined));

const yesNo = (value: unknown): string => (value ? t('invoice.yes') : t('invoice.no'));

const columns = computed<DataTableColumn<SeriesOut>[]>(() => [
  { key: 'code', label: t('invoice.series.columns.code'), sortable: true, format: (_, row) => `${row.code} · ${row.year}` },
  { key: 'name', label: t('invoice.series.columns.name'), sortable: true, priority: 1, minWidth: '8rem', format: (_, row) => row.display_name || '—' },
  {
    key: 'invoice_type',
    label: t('invoice.series.columns.type'),
    sortable: true,
    priority: 2,
    minWidth: '7rem',
    format: (_, row) => t(`invoice.typeNames.${row.invoice_type}`),
    exportOptions: TYPE_CODES.map((code) => ({ value: code, label: t(`invoice.typeNames.${code}`) })),
  },
  { key: 'prefix', label: t('invoice.series.columns.prefix'), sortable: true, priority: 6, format: (value) => (value ? String(value) : '—') },
  {
    key: 'format',
    label: t('invoice.series.columns.format'),
    priority: 7,
    // «PREFIJO-AAAA-NNNNNN» whole.
    minWidth: '12rem',
    format: (value) => (value ? String(value) : t('invoice.series.defaultFormat')),
  },
  { key: 'current_number', label: t('invoice.series.columns.number'), sortable: true, priority: 5, align: 'right', minWidth: '7.5rem' },
  { key: 'is_active', label: t('invoice.series.columns.active'), sortable: true, priority: 4, format: yesNo },
  { key: 'is_default', label: t('invoice.series.columns.default'), sortable: true, priority: 3, minWidth: '5.75rem', format: (value) => (value ? t('invoice.yes') : '—') },
]);

const actions = computed<DataTableAction<SeriesOut>[]>(() =>
  canManage.value ? [{ id: 'edit', label: t('invoice.series.actions.edit'), icon: 'ion:create-outline', pinned: true }] : [],
);

const formOpen = shallowRef(false);
const editing = shallowRef<SeriesOut | null>(null);
const year = computed(() => numbering.data.value?.fiscal_year ?? new Date().getFullYear());

function add(): void {
  editing.value = null;
  formOpen.value = true;
}

function edit(row: SeriesOut): void {
  if (!canManage.value) return;
  editing.value = row;
  formOpen.value = true;
}

function onAction({ actionId, row }: { actionId: string; row: SeriesOut }): void {
  if (actionId === 'edit') edit(row);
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
      testid="invoice-series"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      testid="invoice-series"
      fill
      server-side
      :list-query="{ operation: 'invoice.series.list', params: table.query.value }"
      searchable
      :row-clickable="canManage"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('invoice.series.entity.one'), many: $t('invoice.series.entity.many') }"
      :loading="status === 'loading'"
      :error="tableError"
      :addable="canManage"
      :actions="actions"
      :search-placeholder="$t('invoice.series.search')"
      :labels="{ add: $t('invoice.series.add'), loading: $t('invoice.series.loading'), loadError: $t('invoice.series.loadError'), retry: $t('invoice.live.retry') }"
      :columns="columns"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="edit"
      @action="onAction"
      @add="add"
      @retry="refresh()"
    >
      <template #empty>
        <EmptyState
          data-testid="invoice-series-empty"
          icon="layers-outline"
          :heading="table.filtered.value ? $t('invoice.series.noResults') : $t('invoice.series.empty')"
        />
      </template>
    </DataTable>
    <SeriesFormModal
      v-if="canManage"
      v-model:open="formOpen"
      :series="editing"
      :year="year"
    />
  </AppPage>
</template>
