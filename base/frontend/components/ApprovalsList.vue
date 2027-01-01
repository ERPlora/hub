<script setup lang="ts">
// Employees › Approvals: the read-only record of each action a manager may approve, with their PIN or badge or done by
// whoever needs no approval. Each action is named in its app's words, never by the command's technical name. The
// server pages, searches, filters and sorts the whole record, and the table's «Download» reads it (its CSV is the
// record's own export).
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilterOption,
  type DataTableFilters,
  formatDateTime,
  liveListOf,
  StatusPill,
  tablePaging,
  useServerTable,
} from '@erplora/ui/components';
import { computed, ref } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import type { ApprovalListIn, ApprovalOut } from '../../../frontend/generated/operation-types/base';
import { whoDidIt } from '../lib/who-acted';
import { useBusinessZone } from '../lib/zone';
import { readFailed } from '../../../base/frontend/lib/live-read';

const { t, locale } = useBaseI18n();
const zone = useBusinessZone();
const filters = ref<DataTableFilters>({});
const list = useServerTable<NonNullable<ApprovalListIn['sort']>, 'split'>({
  operation: 'base.approval.list',
  sort: '-at',
  sortForm: 'split',
  pageSize: 20,
  filters: () => filters.value,
  narrowed: () => Object.values(filters.value).some((value) => value !== ''),
});
const paging = tablePaging(list);

// What the person has on screen, without the page: the search, the active filters (the table drops the empty ones) and
// the order.
const query = computed(() => list.query.value as ApprovalListIn);
const { data, status, refresh, error } = liveListOf('approvals')('base.approval.list', () => query.value, () => list.windows.value);

const rows = computed<ApprovalOut[]>(() => data.value?.approvals ?? []);
const failed = computed(() => readFailed(status.value, error.value, data.value !== undefined) && data.value === undefined);

/** The actions of the whole record, by their names without figures (a row says «… 50 %»), each once and in
 *  alphabetical order: what the «Action» filter offers. */
const actions = computed<DataTableFilterOption[]>(() =>
  (data.value?.actions ?? [])
    .map(({ operation, label }) => ({ value: operation, label }))
    .sort((a, b) => a.label.localeCompare(b.label, locale.value)),
);
const ways = computed<DataTableFilterOption[]>(() =>
  (['pin', 'badge', 'role'] satisfies ApprovalOut['way'][]).map((way) => ({ value: way, label: t(`base.approvals.way.${way}`) })),
);
const uses = computed<DataTableFilterOption[]>(() => [
  { value: 'true', label: t('base.approvals.used') },
  { value: 'false', label: t('base.approvals.unused') },
]);

const columns = computed<DataTableColumn<ApprovalOut>[]>(() => [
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
    format: (value: unknown) => formatDateTime(value as string, locale.value, { timeZone: zone.value }),
    filter: { type: 'daterange' },
    sortable: true,
  },
  { key: 'approved_by', label: t('base.approvals.columns.approvedBy'), priority: 2, sortable: true },
  {
    key: 'requested_by',
    label: t('base.approvals.columns.requestedBy'),
    priority: 4,
    sortable: true,
    format: (_, row) => whoDidIt(t, row.requested_by, row.requested_by_platform),
  },
  {
    key: 'way',
    label: t('base.approvals.columns.way'),
    priority: 5,
    sortable: true,
    format: (value: unknown) => t(`base.approvals.way.${value as ApprovalOut['way']}`),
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
      :table="list"
      searchable
      :filters="filters"
      :columns="columns"
      :rows="rows"
      :total="data?.total ?? 0"
      v-bind="paging"
      :page-size-options="[]"
      :search-placeholder="t('base.approvals.search')"
      :empty-message="list.filtered.value ? t('base.approvals.noMatches') : t('base.approvals.empty')"
      :loading="data === undefined && !failed"
      :error="failed ? t('base.approvals.error') : undefined"
      route-query="approvals"
      @update:filters="filters = $event"
      @retry="refresh()"
    >
      <template #used="{ row }">
        <StatusPill
          data-testid="approvals-used"
          size="sm"
          :tone="(row as ApprovalOut).used ? 'success' : 'neutral'"
          :label="t((row as ApprovalOut).used ? 'base.approvals.used' : 'base.approvals.unused')"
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
