<script setup lang="ts">
// Modifiers (WORKBOOK «Pantallas · Suplementos»; MODIFIER-F01 to F03): the live `modifier.group.list` in a
// server-side DataTable with the old screen's columns — Name (sorted and filtered), «On the kitchen
// ticket» (the name when empty, Toast's rule), Choice (the rule, filtered by required or optional) and
// Order — plus Options and «Applies to»; «Search…» (name and kitchen name), by order then name, 50 a page.
// «New group» and Edit (whoever may manage) open the form; Delete asks first, saying how many options go
// and where it stops applying. A row opens the group's sheet (its options and what it applies to), to
// everyone, over the list with an address of its own, which the table keeps. Changes come back through the stream.
import {
  ConfirmDialog,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  useRecordWindow,
} from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import GroupFormModal from '../components/GroupFormModal.vue';
import GroupSheet from '../components/GroupSheet.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { useT } from '../composables/useT';
import { choiceRule } from '../lib/format';
import type { GroupListIn, GroupOut, GroupSort } from '../operations';
import { tablePaging } from '../../../../base/frontend/lib/server-page';

const session = useSession();
const t = useT();
const canManage = computed(() => session.can('modifier.manage'));

const table = useServerTable({ sort: 'sort_order' });
const paging = tablePaging(table);
const filters = ref<DataTableFilters>({});

/** The table's filters as the query takes them. */
const query = computed<Partial<GroupListIn>>(() => {
  const f = filters.value;
  return {
    ...(f.name ? { name: f.name } : {}),
    ...(f.required ? { required: f.required === 'true' } : {}),
  };
});

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  table.restart({ narrowed: Object.keys(now).length > 0 });
}

const listParams = () => ({ ...query.value, ...table.query.value, sort: table.query.value.sort as GroupSort });
const { data: result, status, error, refresh } = useLiveList('modifier.group.list', listParams, () => table.windows.value);
table.followResult(result);
const blocked = computed(() => blockingError(error.value));

const columns = computed<DataTableColumn<GroupOut>[]>(() => [
  { key: 'name', label: t('modifier.groups.columns.name'), sortable: true, filter: { type: 'text' } },
  { key: 'kitchen_name', label: t('modifier.groups.columns.kitchen'), priority: 4, minWidth: '11rem', exportKey: 'ticket_name', format: (_, row) => row.ticket_name },
  {
    key: 'min_choices',
    label: t('modifier.groups.columns.choice'),
    sortable: true,
    priority: 1,
    // «Obligatorio (mín. 1) · máx. 1» whole.
    minWidth: '14rem',
    format: (_, row) => choiceRule(row, t),
    // A file says whether it must be chosen, the yes or no its filter asks.
    exportKey: 'is_required',
    filter: {
      type: 'select',
      key: 'required',
      options: [
        { value: 'true', label: t('modifier.groups.required.yes') },
        { value: 'false', label: t('modifier.groups.required.no') },
      ],
    },
  },
  {
    key: 'option_count',
    label: t('modifier.groups.columns.options'),
    sortable: true,
    priority: 2,
    align: 'right',
    minWidth: '6.25rem',
    format: (_, row) => String(row.option_count),
  },
  { key: 'link_count', label: t('modifier.groups.columns.links'), sortable: true, priority: 3, align: 'right', minWidth: '7rem', format: (_, row) => String(row.link_count) },
  { key: 'sort_order', label: t('modifier.groups.columns.order'), sortable: true, priority: 5, align: 'right', format: (_, row) => String(row.sort_order) },
]);

const actions = computed<DataTableAction<GroupOut>[]>(() =>
  canManage.value
    ? [
        { id: 'edit', label: t('modifier.groups.actions.edit'), icon: 'create-outline' },
        { id: 'delete', label: t('modifier.groups.actions.delete'), icon: 'trash-outline', color: 'danger' },
      ]
    : [],
);

// The form (new or edit) and the sheet (a row).
const editing = ref<GroupOut | null>(null);
const formOpen = ref(false);
function openForm(group: GroupOut | null): void {
  editing.value = group;
  formOpen.value = true;
}
const client = useLiveClient();
/** The group whose sheet is open, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: viewing, open: sheetOpen, show: openSheet } = useRecordWindow<GroupOut>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('modifier.group.get', { id }),
  readError: () => t('modifier.groups.loadError'),
});

// Deleting, after its confirmation.
const remove = useCommand('modifier.group.delete');
const deleting = ref<GroupOut | null>(null);
const deleteOpen = ref(false);
const consequences = computed(() => {
  const group = deleting.value;
  if (!group) return [];
  return [
    ...(group.option_count > 0 ? [t('modifier.groups.delete.options', { count: group.option_count })] : []),
    ...(group.link_count > 0 ? [t('modifier.groups.delete.links', { count: group.link_count })] : []),
  ];
});

async function confirmDelete(): Promise<void> {
  if (!deleting.value) return;
  try {
    await remove.run({ id: deleting.value.id });
  } catch {
    return; // The dialog says why.
  }
  deleteOpen.value = false;
}

function onAction({ actionId, row }: { actionId: string; row: GroupOut }): void {
  if (actionId === 'edit') openForm(row);
  if (actionId === 'delete') {
    remove.error.value = null;
    deleting.value = row;
    deleteOpen.value = true;
  }
}
</script>

<template>
  <AppPage
    :title="$t('modifier.title')"
    content-layout="fill"
  >
    <PageNotices
      testid="modifier-groups"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:record="record"
      testid="modifier-groups"
      :list-query="{ operation: 'modifier.group.list', params: listParams() }"
      fill
      server-side
      searchable
      row-clickable
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      v-bind="paging"
      :entity-label="{ one: $t('modifier.groups.entity.one'), many: $t('modifier.groups.entity.many') }"
      :loading="status === 'loading'"
      :error="status === 'error' && !blocked ? $t('modifier.groups.loadError') : undefined"
      :addable="canManage"
      :actions="actions"
      :search-placeholder="$t('modifier.groups.search')"
      :labels="{ add: $t('modifier.groups.new'), loadError: $t('modifier.groups.loadError'), retry: $t('modifier.live.retry') }"
      :columns="columns"
      route-query
      @filters-change="onFilters"
      @row-click="openSheet"
      @add="openForm(null)"
      @action="onAction"
      @retry="refresh()"
    >
      <template #empty>
        <EmptyState
          data-testid="modifier-groups-empty"
          icon="lucide:sliders-horizontal"
          :heading="table.filtered.value ? $t('modifier.noResults') : $t('modifier.groups.empty')"
          :message="table.filtered.value ? $t('modifier.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <GroupFormModal
      v-model:open="formOpen"
      :group="editing"
    />
    <GroupSheet
      v-if="viewing"
      v-model:open="sheetOpen"
      :group="viewing"
      @closed="viewing = null"
    />
    <ConfirmDialog
      v-model:open="deleteOpen"
      testid="modifier-groups-delete"
      tone="danger"
      :title="t('modifier.groups.delete.title')"
      :message="deleting ? t('modifier.groups.delete.message', { name: deleting.name }) : ''"
      :consequences="consequences"
      :confirm-label="t('modifier.groups.delete.confirm')"
      :cancel-label="t('modifier.cancel')"
      :pending="remove.pending.value"
      :error="remove.error.value"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
    />
  </AppPage>
</template>
