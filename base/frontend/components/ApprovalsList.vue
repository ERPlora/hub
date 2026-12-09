<script setup lang="ts">
// Employees › Approvals: the read-only record of each action a manager may approve, with their PIN or badge or done by
// whoever needs no approval. Each action is named in its app's words, never by the command's technical name. The
// server pages, searches, filters and sorts the whole record, and the table's «Download» reads it (its CSV is the
// record's own export).
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilterOption,
  formatDateTime,
  StatusPill,
} from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { stepBackWhenEmptied } from '../lib/emptied-page';
import { useBaseI18n } from '../lib/i18n';
import { useServerPage } from '../lib/server-page';
import type { ApprovalListQuery, ApprovalRow, ApprovalSort, ApprovalWay } from '../operations/approvals';

const { t, locale } = useBaseI18n();
const list = useServerPage<ApprovalSort>({ sort: 'at', dir: 'desc', pageSize: 20 });

// What the person has on screen, without the page: the search, the active filters (the table drops the empty ones) and
// the order. Also the query the table's «Download» and «Analyze» read.
const query = computed<ApprovalListQuery>(() => ({
  ...(list.words.value ? { search: list.words.value } : {}),
  ...list.filters.value,
  sort: list.sort.value,
  dir: list.dir.value,
}));
const { data, status, refresh } = useLive('base.approval.list', () => ({ ...query.value, ...list.window.value }));
const shown = computed(() => data.value && { rows: data.value.approvals, total: data.value.total, offset: list.window.value.offset });
stepBackWhenEmptied(shown, list.pageSize, list.goToPage);

const rows = computed<ApprovalRow[]>(() => data.value?.approvals ?? []);
const failed = computed(() => status.value === 'error' && data.value === undefined);

/** The actions of the whole record, by their names without figures (a row says «… 50 %»), each once and in
 *  alphabetical order: what the «Action» filter offers. */
const actions = computed<DataTableFilterOption[]>(() =>
  (data.value?.actions ?? [])
    .map(({ operation, label }) => ({ value: operation, label }))
    .sort((a, b) => a.label.localeCompare(b.label, locale.value)),
);
const ways = computed<DataTableFilterOption[]>(() =>
  (['pin', 'badge', 'role'] satisfies ApprovalWay[]).map((way) => ({ value: way, label: t(`base.approvals.way.${way}`) })),
);
const uses = computed<DataTableFilterOption[]>(() => [
  { value: 'true', label: t('base.approvals.used') },
  { value: 'false', label: t('base.approvals.unused') },
]);

const columns = computed<DataTableColumn<ApprovalRow>[]>(() => [
  {
    key: 'action',
    label: t('base.approvals.columns.action'),
    filter: { type: 'select', key: 'operation', options: actions.value },
  },
  {
    key: 'at',
    label: t('base.approvals.columns.at'),
    priority: 1,
    // «12/6/26, 4:40 PM» whole.
    minWidth: '9.5rem',
    format: (value: unknown) => formatDateTime(value as string, locale.value),
    filter: { type: 'daterange' },
    sortable: true,
  },
  { key: 'approved_by', label: t('base.approvals.columns.approvedBy'), priority: 2, sortable: true },
  { key: 'requested_by', label: t('base.approvals.columns.requestedBy'), priority: 4, sortable: true },
  {
    key: 'way',
    label: t('base.approvals.columns.way'),
    priority: 5,
    sortable: true,
    format: (value: unknown) => t(`base.approvals.way.${value as ApprovalWay}`),
    filter: { type: 'select', options: ways.value },
  },
  {
    key: 'used',
    label: t('base.approvals.columns.used'),
    priority: 3,
    cell: 'used',
    sortable: true,
    filter: { type: 'select', options: uses.value },
  },
]);
</script>

<template>
  <section class="approvals">
    <DataTable
      v-model:search="list.search.value"
      testid="approvals"
      :title="t('base.employees.tabs.approvals')"
      server-side
      :list-query="{ operation: 'base.approval.list', params: { ...query } }"
      searchable
      :filters="list.filters.value"
      :columns="columns"
      :rows="rows"
      :total="data?.total ?? 0"
      :page="list.page.value"
      :page-size="list.pageSize.value"
      :page-size-options="[]"
      :max-window="list.max"
      :sort="list.sort.value"
      :sort-dir="list.dir.value"
      :search-placeholder="t('base.approvals.search')"
      :empty-message="list.filtered.value ? t('base.approvals.noMatches') : t('base.approvals.empty')"
      :loading="data === undefined && !failed"
      :error="failed ? t('base.approvals.error') : undefined"
      route-query="approvals"
      @update:filters="list.setFilters"
      @page-change="list.goToPage"
      @load-more="list.loadMore"
      @sort-change="list.setSort"
      @retry="refresh()"
    >
      <template #used="{ row }">
        <StatusPill
          data-testid="approvals-used"
          size="sm"
          :tone="(row as ApprovalRow).used ? 'success' : 'neutral'"
          :label="t((row as ApprovalRow).used ? 'base.approvals.used' : 'base.approvals.unused')"
        />
      </template>
    </DataTable>
  </section>
</template>

<style scoped>
.approvals {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
