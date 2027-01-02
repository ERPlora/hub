<script setup lang="ts">
// VeriFactu → Events (VERIFACTU-F31; the old `erp-verifactu-events`): «Audit events», the live
// `verifactu.event.list` in a server-side DataTable — When (the business's clock), Severity, Type and Message, which
// the server composes in the reader's language —, the newest first, search «Search type or message…» (the words that
// show, in Spanish or English) and, behind the table's funnel, the filters of When (by day), Severity and Type on
// their columns. Unlike the old screen it follows itself.
import { type DataTableColumn, type DataTableFilters, DataTable, EmptyState, formatDateTime, StatusPill } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import { useServerTable } from '../composables/useServerTable';
import { useLocale, useT } from '../composables/useT';
import { backwardsDays, filterParams, filtersInUse } from '../lib/filters';
import { EVENT_KINDS, SEVERITIES, severityTone } from '../lib/record';
import type { EventListIn, EventOut } from '../../../../frontend/generated/operation-types/verifactu';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('verifactu');

const router = useRouter();
const t = useT();
const locale = useLocale();
const zone = useBusinessZone();

/** The table's filters (its funnel): a filter not in use is absent. */
const filters = ref<DataTableFilters>({});
const table = useServerTable('verifactu.event.list', {
  sort: 'created_at',
  dir: 'desc',
  maxSearch: 120,
  filters: (): Partial<EventListIn> => filterParams(filters.value),
  narrowed: () => filtersInUse(filters.value) > 0,
});
const { data: result, status, pending, error, refresh } = table;
const blocked = computed(() => blockingError(error.value));
/** What the server refused (a 422 of the list) and a day «until» before its «from», under each filter: the rows stay. */
const filterErrors = computed<Record<string, string>>(() => ({
  ...(error.value?.fields ?? {}),
  ...Object.fromEntries(backwardsDays(filters.value).map((name) => [name, t('verifactu.filters.dateOrder')])),
}));
const tableError = computed(() => (readFailed(status.value, error.value, result.value !== undefined) && !Object.keys(error.value?.fields ?? {}).length ? error.value?.message : undefined));

const columns = computed<DataTableColumn<EventOut>[]>(() => [
  {
    key: 'created_at',
    label: t('verifactu.events.columns.when'),
    sortable: true,
    minWidth: '12rem',
    format: (_, row) => formatDateTime(row.created_at, locale.value, { timeZone: zone.value }),
    filter: { type: 'daterange', keys: ['date_from', 'date_to'] },
  },
  {
    key: 'severity',
    label: t('verifactu.events.columns.severity'),
    sortable: true,
    cell: 'severity',
    priority: 1,
    minWidth: '6rem',
    format: (_, row) => t(`verifactu.severity.${row.severity}`),
    filter: { type: 'select', options: SEVERITIES.map((value) => ({ value, label: t(`verifactu.severity.${value}`) })) },
  },
  {
    key: 'kind',
    label: t('verifactu.events.columns.type'),
    sortable: true,
    priority: 2,
    minWidth: '8rem',
    format: (_, row) => t(`verifactu.kind.${row.kind}`),
    filter: { type: 'select', options: EVENT_KINDS.map((value) => ({ value, label: t(`verifactu.kind.${value}`) })) },
  },
  { key: 'message', label: t('verifactu.events.columns.message'), priority: 3, minWidth: '14rem' },
]);

function open(row: EventOut): void {
  if (row.record_id) void router.push(`/verifactu/records/${row.record_id}`);
}
</script>

<template>
  <AppPage
    :title="$t('verifactu.events.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('verifactu.tabs.label')"
  >
    <PageNotices
      testid="verifactu-events"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:filters="filters"
      testid="verifactu-events"
      fill
      server-side
      :table="{ listQuery: computed(() => ({ operation: 'verifactu.event.list', params: table.query.value })) }"
      searchable
      :filter-errors="filterErrors"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('verifactu.events.entity.one'), many: $t('verifactu.events.entity.many') }"
      :loading="pending"
      :error="tableError"
      :search-placeholder="$t('verifactu.events.search')"
      :labels="{ loading: $t('verifactu.events.loading'), loadError: $t('verifactu.events.loadError'), retry: $t('verifactu.live.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="open"
      @retry="refresh()"
    >
      <template #severity="{ row }">
        <StatusPill
          size="sm"
          :tone="severityTone(row.severity)"
          :label="$t(`verifactu.severity.${row.severity}`)"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="verifactu-events-empty"
          icon="time-outline"
          :heading="table.filtered.value ? $t('verifactu.records.noResults') : $t('verifactu.events.empty')"
        />
      </template>
    </DataTable>
  </AppPage>
</template>
