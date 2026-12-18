<script setup lang="ts">
// Tables → Tables (WORKBOOK «Pantallas · Mesas»; TABLE-F02, F04, F05): the live `table.table.list` in a
// server-side DataTable in natural order (2 before 10: the server sorts, so pages are cut right) —
// Number, Name, Zone, Capacity and Status (right now) —, «Search table…» (number and name), column filters
// (zone, capacity, status), 50 a page. «+» (whoever may add tables) opens «New table»;
// Edit and a row (whoever may change them) open «Edit table», at an address of its own that the table keeps; Delete
// (owner and admin) asks first.
import {
  ConfirmDialog,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  StatusPill,
  useRecordWindow,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import TableFormModal from '../components/TableFormModal.vue';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { useT } from '../composables/useT';
import { STATUS_TONE } from '../lib/floor';
import type { TableStatus } from '../operations/fields';
import type { TableOut } from '../operations/floor';
import type { TableListIn } from '../operations/tables';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { wholeFilter, wholeFilterErrors } from '../../../../base/frontend/lib/whole-filters';

const tabs = useAppTabs('table');

const STATUSES: readonly TableStatus[] = ['available', 'occupied', 'reserved', 'blocked'];

const session = useSession();
const t = useT();
const canAdd = computed(() => session.can('table.add_table'));
const canChange = computed(() => session.can('table.change_table'));
const canDelete = computed(() => session.can('table.delete_table'));

const table = useServerTable({ sort: 'number' });
const filters = ref<DataTableFilters>({});
/** Under an end of a whole-number filter that holds none, what it cannot be read as (it is not asked for). */
const filterErrors = computed(() => wholeFilterErrors(filters.value, ['capacity_from', 'capacity_to'], t));
const query = computed<Partial<TableListIn>>(() => {
  const f = filters.value;
  const out: Partial<TableListIn> = {
    ...(f.number ? { number: f.number } : {}),
    ...(f.name ? { name: f.name } : {}),
    ...(f.zone_id ? { zone_id: f.zone_id } : {}),
    ...(f.status ? { status: f.status as TableStatus } : {}),
  };
  const min = wholeFilter(f.capacity_from);
  const max = wholeFilter(f.capacity_to);
  if (min !== undefined) out.capacity_min = min;
  if (max !== undefined) out.capacity_max = max;
  return out;
});

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  table.restart({ narrowed: Object.keys(now).length > 0 });
}

/** What the list is asked with now: its filters, its search and its order, never its page. */
const listParams = computed(() => ({ ...query.value, ...table.query.value }));
const { data: result, status, error, refresh } = useLiveList('table.table.list', () => listParams.value, () => table.windows.value);
table.followResult(result);
const blocked = computed(() => blockingError(error.value));

// The zones of the filter and of the form (a room has a handful).
const { data: zoneList } = useLive('table.zone.list', { limit: 100 });
const zones = computed(() => zoneList.value?.rows ?? []);

const columns = computed<DataTableColumn<TableOut>[]>(() => [
  {
    key: 'number',
    label: t('table.tables.columns.number'),
    sortable: true,
    format: (_, row) => t('table.tableLabel', { number: row.number }),
    filter: { type: 'text' },
  },
  { key: 'name', label: t('table.tables.columns.name'), sortable: true, priority: 4, format: (_, row) => row.name || t('table.none'), filter: { type: 'text' } },
  {
    key: 'zone_name',
    label: t('table.tables.columns.zone'),
    sortable: true,
    priority: 3,
    format: (_, row) => row.zone_name ?? t('table.form.noZone'),
    exportOptions: [{ value: '', label: t('table.form.noZone') }],
    filter: { type: 'select', key: 'zone_id', options: zones.value.map((zone) => ({ value: zone.id, label: zone.name })) },
  },
  { key: 'capacity', label: t('table.tables.columns.capacity'), sortable: true, align: 'right', priority: 2, format: (_, row) => String(row.capacity), filter: { type: 'range' } },
  {
    key: 'status',
    label: t('table.tables.columns.status'),
    sortable: true,
    priority: 1,
    cell: 'status',
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`table.status.${value}`) })) },
  },
]);

const actions = computed<DataTableAction<TableOut>[]>(() => [
  ...(canChange.value ? [{ id: 'edit', label: t('table.tables.actions.edit'), icon: 'create-outline' }] : []),
  ...(canDelete.value ? [{ id: 'delete', label: t('table.tables.actions.delete'), icon: 'trash-outline', color: 'danger' }] : []),
]);

const client = useLiveClient();
/** The table open in its window, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: editing, open: formOpen, show: openForm, create } = useRecordWindow<TableOut>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('table.table.get', { id }),
  readError: () => t('table.tables.loadError'),
  allowed: () => canChange.value,
});

const removal = useCommand('table.table.delete');
const deleting = ref<TableOut | null>(null);
const deleteOpen = ref(false);

async function confirmDelete(): Promise<void> {
  if (!deleting.value) return;
  try {
    await removal.run({ id: deleting.value.id });
  } catch {
    return; // The dialog says why.
  }
  deleteOpen.value = false;
}

function onAction({ actionId, row }: { actionId: string; row: TableOut }): void {
  if (actionId === 'edit') openForm(row);
  if (actionId === 'delete') {
    removal.error.value = null;
    deleting.value = row;
    deleteOpen.value = true;
  }
}
</script>

<template>
  <AppPage
    :title="$t('table.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('table.tabs.label')"
  >
    <PageNotices
      testid="table-tables"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:record="record"
      testid="table-tables"
      fill
      server-side
      :list-query="{ operation: 'table.table.list', params: listParams }"
      searchable
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('table.tables.entity.one'), many: $t('table.tables.entity.many') }"
      :loading="status === 'loading'"
      :error="status === 'error' && !blocked ? $t('table.tables.loadError') : undefined"
      :filter-errors="filterErrors"
      :addable="canAdd"
      :row-clickable="canChange"
      :actions="actions"
      :search-placeholder="$t('table.tables.search')"
      :labels="{ add: $t('table.tables.new'), loadError: $t('table.tables.loadError'), retry: $t('table.live.retry') }"
      :columns="columns"
      route-query
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="(row: TableOut) => canChange && openForm(row)"
      @add="create()"
      @action="onAction"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="STATUS_TONE[row.status]"
          :label="t(`table.status.${row.status}`)"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="table-tables-empty"
          icon="grid-outline"
          :heading="table.filtered.value ? $t('table.noResults') : $t('table.tables.empty')"
          :message="table.filtered.value ? $t('table.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <TableFormModal
      v-model:open="formOpen"
      :table="editing"
      :zones="zones"
      :copy-link="!!editing"
      :can-delete="canDelete"
    />
    <ConfirmDialog
      v-model:open="deleteOpen"
      testid="table-tables-delete"
      tone="danger"
      :title="deleting ? t('table.form.deleteTitle', { number: deleting.number }) : ''"
      :message="t('table.form.deleteMessage')"
      :confirm-label="t('table.form.deleteConfirm')"
      :cancel-label="t('table.cancel')"
      :pending="removal.pending.value"
      :error="removal.error.value"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
    />
  </AppPage>
</template>
