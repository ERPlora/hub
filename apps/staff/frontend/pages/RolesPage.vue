<script setup lang="ts">
// Staff → Roles (WORKBOOK «Pantallas · Roles»; STAFF-F04, F23): the live `staff.role.list` in a
// server-side DataTable — Role (its colour, and «Retired» on a retired one), Description and Members
// (the active people who hold it) —, «Search role…», sort by any column, filters behind the table's funnel, 50 a page. Whoever
// manages roles adds («New») and opens a row («Edit · {name}», where a role is also retired), at an address of its own
// that the table keeps. Changes come back through the stream.
import {
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  DataTable,
  EmptyState,
  StatusPill,
  useRecordWindow,
} from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, ref, watch } from 'vue';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import RoleFormModal from '../components/RoleFormModal.vue';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { useT } from '../composables/useT';
import type { RoleListIn, RoleOut } from '../operations/roles';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { wholeFilter, wholeFilterErrors } from '../../../../base/frontend/lib/whole-filters';

const tabs = useAppTabs('staff');

const session = useSession();
const t = useT();
const canManage = computed(() => session.can('staff.manage_settings'));

const table = useServerTable({ sort: 'name' });
/** The table's filters (its funnel): a filter not in use is absent. */
const filters = ref<DataTableFilters>({});
const filterErrors = computed(() => wholeFilterErrors(filters.value, ['member_count_min', 'member_count_max'], t));
watch(filters, (now) => table.restart({ narrowed: Object.keys(now).length > 0 }));

/** The filters as the query takes them: status is a yes/no, members are whole numbers (one that is none is said under
 *  its box and not asked for). */
function filterParams(values: DataTableFilters): Partial<RoleListIn> {
  const { is_active: active, member_count_min: min, member_count_max: max, ...rest } = values;
  return {
    ...rest,
    ...(active ? { is_active: active === 'true' } : {}),
    ...(wholeFilter(min) !== undefined ? { member_count_min: wholeFilter(min) } : {}),
    ...(wholeFilter(max) !== undefined ? { member_count_max: wholeFilter(max) } : {}),
  };
}

const {
  data: result,
  status,
  error,
  refresh,
} = useLiveList(
  'staff.role.list',
  () => ({ ...filterParams(filters.value), ...table.query.value }),
  () => table.windows.value,
);
table.followResult(result);
const blocked = computed(() => blockingError(error.value));

/** The filters with no column of their own, after Members from–to (on its column). */
const filterFields = computed<DataTableFilterField[]>(() => [
  {
    type: 'select',
    key: 'is_active',
    label: t('staff.roles.filters.state'),
    options: [
      { value: 'true', label: t('staff.roles.filters.active') },
      { value: 'false', label: t('staff.roles.filters.retired') },
    ],
  },
  { type: 'text', key: 'color', label: t('staff.roles.filters.color') },
]);

const columns = computed<DataTableColumn<RoleOut>[]>(() => [
  { key: 'name', label: t('staff.roles.columns.name'), sortable: true, cell: 'name' },
  {
    key: 'description',
    label: t('staff.roles.columns.description'),
    sortable: true,
    priority: 2,
    minWidth: '14rem',
    format: (_, row) => row.description.trim() || '—',
  },
  {
    key: 'member_count',
    label: t('staff.roles.columns.members'),
    sortable: true,
    align: 'right',
    priority: 1,
    minWidth: '6rem',
    format: (_, row) => String(row.member_count),
    filter: { type: 'range', keys: ['member_count_min', 'member_count_max'], min: 0, step: 1 },
  },
]);

const client = useLiveClient();
/** The role open in its window, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: editing, open: formOpen, show, create } = useRecordWindow<RoleOut>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('staff.role.detail', { id }),
  readError: () => t('staff.roles.loadError'),
  allowed: () => canManage.value,
});

function openForm(role: RoleOut): void {
  if (canManage.value) show(role);
}
</script>

<template>
  <AppPage
    :title="$t('staff.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('staff.tabs.label')"
  >
    <PageNotices
      testid="staff-roles"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:filters="filters"
      v-model:record="record"
      :filter-errors="filterErrors"
      testid="staff-roles"
      fill
      server-side
      :list-query="{ operation: 'staff.role.list', params: { ...filterParams(filters), ...table.query.value } }"
      searchable
      :filter-fields="filterFields"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('staff.roles.entity.one'), many: $t('staff.roles.entity.many') }"
      :loading="status === 'loading'"
      :error="status === 'error' && !blocked ? error?.message : undefined"
      :addable="canManage"
      :row-clickable="canManage"
      :search-placeholder="$t('staff.roles.search')"
      :labels="{ add: $t('staff.add'), loadError: $t('staff.roles.loadError'), retry: $t('staff.live.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="openForm"
      @add="create()"
      @retry="refresh()"
    >
      <template #name="{ row }">
        <span class="staff-role">
          <span
            v-if="row.color"
            class="staff-role__dot"
            :style="{ background: row.color }"
            aria-hidden="true"
          />
          <span>{{ row.name }}</span>
          <StatusPill
            v-if="!row.is_active"
            size="sm"
            tone="neutral"
            data-testid="staff-roles-retired"
            :label="$t('staff.roles.retired')"
          />
        </span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="staff-roles-empty"
          icon="shield-outline"
          :heading="table.filtered.value ? $t('staff.noResults') : $t('staff.roles.empty')"
          :message="table.filtered.value ? $t('staff.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <RoleFormModal
      v-if="canManage"
      v-model:open="formOpen"
      :role="editing"
      :copy-link="!!editing"
    />
  </AppPage>
</template>

<style scoped>
.staff-role {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
}
.staff-role__dot {
  flex: none;
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
}
</style>
