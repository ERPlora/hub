<script setup lang="ts">
// Tasks → Projects (WORKBOOK «Pantallas · Proyectos»; TASK-F12 to F14): the live `task.project.list` in a
// server-side DataTable — Name, Code, Color (with its swatch) and Active (Yes / No, a list filter) —, the
// newest first, «Search code or name…», column filters behind the toolbar funnel, 50 a
// page. A row and its «Open» open the project's sheet, at an address of its own that the table keeps; «+», for whoever
// manages projects, opens «New project».
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  useRecordWindow,
} from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import ProjectFormModal from '../components/ProjectFormModal.vue';
import ProjectSheet from '../components/ProjectSheet.vue';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { useT } from '../composables/useT';
import type { ProjectListIn, ProjectOut, ProjectSort } from '../operations';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

const tabs = useAppTabs('task');

const session = useSession();
const t = useT();
const canManage = computed(() => session.can('task.manage_project'));

const table = useServerTable({ sort: '-created_at' });
const filters = ref<DataTableFilters>({});

const query = computed<Partial<ProjectListIn>>(() => {
  const f = filters.value;
  return {
    ...(f.code ? { code: f.code } : {}),
    ...(f.name ? { name: f.name } : {}),
    ...(f.color ? { color: f.color } : {}),
    ...(f.is_active ? { is_active: f.is_active === 'true' } : {}),
  };
});

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  table.restart({ narrowed: Object.keys(now).length > 0 });
}

/** What the list is asked with now: its filters, its search and its order, never its page. */
const listParams = computed(() => ({ ...query.value, ...(table.query.value as { search?: string; sort: ProjectSort }) }));
const { data: result, status, error, refresh } = useLiveList('task.project.list', () => listParams.value, () => table.windows.value);
table.followResult(result);
const blocked = computed(() => blockingError(error.value));

const columns = computed<DataTableColumn<ProjectOut>[]>(() => [
  { key: 'name', label: t('task.projects.columns.name'), sortable: true, filter: { type: 'text' } },
  { key: 'code', label: t('task.projects.columns.code'), sortable: true, priority: 3, filter: { type: 'text' } },
  {
    key: 'color',
    label: t('task.projects.columns.color'),
    sortable: true,
    priority: 4,
    cell: 'color',
    format: (_, row) => row.color || '—',
    filter: { type: 'text' },
  },
  {
    key: 'is_active',
    label: t('task.projects.columns.active'),
    sortable: true,
    priority: 2,
    format: (_, row) => (row.is_active ? t('task.yes') : t('task.no')),
    filter: {
      type: 'select',
      options: [
        { value: 'true', label: t('task.yes') },
        { value: 'false', label: t('task.no') },
      ],
    },
  },
]);

const actions = computed<DataTableAction<ProjectOut>[]>(() => [
  { id: 'open', label: t('task.actions.open'), icon: 'open-outline', color: 'primary', pinned: true },
]);

const client = useLiveClient();
/** The project whose sheet is open, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: sheetProject, open: sheetOpen, show: openSheet } = useRecordWindow<ProjectOut>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('task.project.detail', { id }),
  readError: () => t('task.projects.loadError'),
});
const formOpen = ref(false);

const swatch = (row: unknown) => (row as ProjectOut).color;
</script>

<template>
  <AppPage
    :title="$t('task.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('task.tabs.label')"
  >
    <PageNotices
      testid="task-projects"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:record="record"
      testid="task-projects"
      fill
      server-side
      :list-query="{ operation: 'task.project.list', params: listParams }"
      searchable
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('task.projects.entity.one'), many: $t('task.projects.entity.many') }"
      :loading="status === 'loading'"
      :error="status === 'error' && !blocked ? $t('task.projects.loadError') : undefined"
      :addable="canManage"
      row-clickable
      :actions="actions"
      :search-placeholder="$t('task.projects.search')"
      :labels="{ add: $t('task.projects.new'), loadError: $t('task.projects.loadError'), retry: $t('task.live.retry') }"
      :columns="columns"
      route-query
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="openSheet"
      @add="formOpen = true"
      @action="({ row }) => openSheet(row)"
      @retry="refresh()"
    >
      <template #color="{ row }">
        <span class="task-projects__color">
          <span
            v-if="swatch(row)"
            class="task-projects__swatch"
            :style="{ background: swatch(row) }"
          />
          {{ swatch(row) || '—' }}
        </span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="task-projects-empty"
          icon="folder-outline"
          :heading="table.filtered.value ? $t('task.noResults') : $t('task.projects.empty')"
          :message="table.filtered.value ? $t('task.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <ProjectFormModal v-model:open="formOpen" />
    <ProjectSheet
      v-if="sheetProject"
      v-model:open="sheetOpen"
      :project-id="sheetProject.id"
    />
  </AppPage>
</template>

<style scoped>
.task-projects__color {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.task-projects__swatch {
  width: 0.8rem;
  height: 0.8rem;
  border-radius: 50%;
  border: 1px solid var(--ion-border-color, #e7e2d6);
  flex: none;
}
</style>
