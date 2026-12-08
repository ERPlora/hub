<script setup lang="ts">
// Kitchen → History, «Kitchen history» (WORKBOOK «Pantallas · Historial»; KITCHEN-F25), live
// (`kitchen.log.list`): what happened in the kitchen, newest first — Action, Ticket (its number), Dish, Who
// («System» for what the platform did: the kitchen by itself, an automation, a recovery), Notes (a reason) and When (the business's date and time) —,
// «Search ticket or notes…» and a filter by action, 50 a page.
import { DataTable, type DataTableColumn, type DataTableFilters, EmptyState } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import { useLiveList } from '../composables/useLiveList';
import { useServerTable } from '../composables/useServerTable';
import { useLocale, useT } from '../composables/useT';
import { formatDateTime } from '../lib/format';
import type { LogAction } from '../operations/fields';
import type { LogOut, LogSort } from '../operations/history';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

const tabs = useAppTabs('kitchen');

const ACTIONS: readonly LogAction[] = [
  'received',
  'created',
  'started',
  'ready',
  'item_ready',
  'item_recalled',
  'item_voided',
  'served',
  'recalled',
  'cancelled',
  'rushed',
  'unrushed',
  'reprinted',
  'deleted',
];

const t = useT();
const locale = useLocale();
const { data: settings } = useLive('kitchen.settings.get', {});
const timezone = computed(() => settings.value?.timezone ?? 'Europe/Madrid');

const table = useServerTable({ sort: '-created_at' });
const filters = ref<DataTableFilters>({});

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  table.restart({ narrowed: Object.keys(now).length > 0 });
}

const LIST = 'kitchen.log.list';
/** The list's read without its page: the table's «Download» and «Analyze» read it whole. */
const listQuery = computed(() => ({
  operation: LIST,
  params: {
    ...(table.query.value.search ? { search: table.query.value.search } : {}),
    ...(filters.value.action ? { action: filters.value.action as LogAction } : {}),
    sort: table.query.value.sort as LogSort,
  },
}));
const { data: result, status, error, refresh } = useLiveList(LIST, () => listQuery.value.params, () => table.windows.value);
table.followResult(result);
const blocked = computed(() => blockingError(error.value));

const columns = computed<DataTableColumn<LogOut>[]>(() => [
  {
    key: 'action',
    label: t('kitchen.history.columns.action'),
    sortable: true,
    format: (_, e) => t(`kitchen.action.${e.action}`),
    filter: { type: 'select', options: ACTIONS.map((value) => ({ value, label: t(`kitchen.action.${value}`) })) },
  },
  // The ticket's whole number («20261206-0038»).
  { key: 'ticket_number', label: t('kitchen.history.columns.ticket'), priority: 2, minWidth: '8.5rem' },
  {
    key: 'item_name',
    label: t('kitchen.history.columns.dish'),
    priority: 3,
    format: (_, e) => [e.item_name, e.station_name && `(${e.station_name})`].filter(Boolean).join(' ') || '—',
  },
  { key: 'actor', label: t('kitchen.history.columns.who'), priority: 4, format: (_, e) => (e.by_platform ? t('kitchen.history.system') : e.actor) },
  { key: 'notes', label: t('kitchen.history.columns.notes'), priority: 5, format: (_, e) => e.notes || '—' },
  {
    key: 'created_at',
    label: t('kitchen.history.columns.when'),
    priority: 1,
    // «12/6/26, 4:40 PM» whole.
    minWidth: '9.5rem',
    sortable: true,
    format: (_, e) => formatDateTime(e.created_at, locale.value, timezone.value),
  },
]);
</script>

<template>
  <AppPage
    :title="$t('kitchen.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('kitchen.tabs.label')"
  >
    <h2
      class="kitchen-history__title"
      data-testid="kitchen-history-title"
    >
      {{ $t('kitchen.history.title') }}
    </h2>
    <PageNotices
      testid="kitchen-history"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      testid="kitchen-history"
      fill
      server-side
      :list-query="listQuery"
      searchable
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('kitchen.history.entity.one'), many: $t('kitchen.history.entity.many') }"
      :loading="status === 'loading'"
      :error="status === 'error' && !blocked ? $t('kitchen.history.loadError') : undefined"
      :search-placeholder="$t('kitchen.history.search')"
      :labels="{ loadError: $t('kitchen.history.loadError'), retry: $t('kitchen.live.retry') }"
      :columns="columns"
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @retry="refresh()"
    >
      <template #empty>
        <EmptyState
          data-testid="kitchen-history-empty"
          icon="time-outline"
          :heading="table.filtered.value ? $t('kitchen.noResults') : $t('kitchen.history.empty')"
          :message="table.filtered.value ? $t('kitchen.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
  </AppPage>
</template>

<style scoped>
.kitchen-history__title {
  margin: 0 0 0.6rem;
  font-size: 1.1rem;
}
</style>
