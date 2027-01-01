<script setup lang="ts">
// Demo items (DEMO-F01, F05, F06): the live list of `demo.item.list` in a server-side DataTable —
// search, status filter (behind the table's funnel), sort, page and page size are the server's — with
// every state of the screen, the «Updated» column (shared formatter) and, for whoever can manage,
// the live figures above it.
// Nothing here refetches: a write anywhere in this business re-runs the queries on the server and
// the new results arrive through the stream. The table's state is the shared `useServerTable` and its rows
// `useLiveList`: a phone grows the rows from the first one at the end of the list, one live window per 100.
import { DataTable, type DataTableFilters, EmptyState, formatDateTime, InlineFeedback, tablePaging, useLiveList, useServerTable } from '@erplora/ui/components';
import type { InputOf, OutputOf } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonBadge } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import ItemStats from '../components/ItemStats.vue';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';

import { readFailed } from '../../../../base/frontend/lib/live-read';
type Row = OutputOf<'demo.item.list'>['rows'][number];
type Sort = NonNullable<InputOf<'demo.item.list'>['sort']>;

const PAGE_SIZES = [10, 25, 50, 100];

const router = useRouter();
const zone = useBusinessZone();
const session = useSession();
const canManage = computed(() => session.can('demo.manage'));

const filters = ref<DataTableFilters>({});
/** The status filter lives behind the table's funnel (the `status` column's filter); one the query does not know is
 *  «All». */
const statusFilter = computed(() => {
  const chosen = filters.value.status;
  return chosen === 'open' || chosen === 'done' ? chosen : undefined;
});
const tableFilters = computed((): Record<string, string> => (statusFilter.value ? { status: statusFilter.value } : {}));

const table = useServerTable<Sort, 'split'>({
  operation: 'demo.item.list',
  sort: '-updated_at',
  sortForm: 'split',
  filters: () => tableFilters.value,
  narrowed: () => statusFilter.value !== undefined,
});
const paging = tablePaging(table);

const { data: result, status, pending, error, refresh } = useLiveList('demo.item.list', () => table.query.value, () => table.windows.value);

const inactive = computed(() => error.value?.code === 'app_inactive');

const open = (row: Row) => router.push(`/demo/items/${row.id}`);
</script>

<template>
  <AppPage
    :title="$t('demo.items.title')"
    content-layout="fill"
  >
    <InlineFeedback
      v-if="status === 'reconnecting'"
      tone="warning"
      data-testid="demo-items-reconnecting"
    >
      {{ $t('demo.live.reconnecting') }}
    </InlineFeedback>

    <InlineFeedback
      v-if="inactive"
      tone="warning"
      data-testid="demo-items-inactive"
      :heading="$t('demo.live.appInactive')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <template v-else>
      <ItemStats v-if="canManage" />
      <DataTable
        v-model:search="table.search.value"
        testid="demo-items"
        server-side
        :table="table"
        searchable
        fill
        :filters="tableFilters"
        row-clickable
        :rows="result?.rows ?? []"
        :total="result?.total ?? 0"
        v-bind="paging"
        :page-size-options="PAGE_SIZES"
        :loading="pending"
        :error="readFailed(status, error, result !== undefined) ? error?.message : undefined"
        :addable="canManage"
        :search-placeholder="$t('demo.items.search')"
        :labels="{ add: $t('demo.items.new'), loadError: $t('demo.items.loadError'), retry: $t('demo.live.retry') }"
        :columns="[
          { key: 'name', label: $t('demo.items.columns.name'), cell: 'name', sortable: true },
          {
            key: 'status',
            label: $t('demo.items.columns.status'),
            cell: 'status',
            sortable: true,
            filter: {
              type: 'select',
              options: [
                { value: 'open', label: $t('demo.status.open') },
                { value: 'done', label: $t('demo.status.done') },
              ],
            },
          },
          { key: 'line_count', label: $t('demo.items.columns.lines'), cell: 'lines', sortable: true },
          { key: 'updated_at', label: $t('demo.items.columns.updated'), cell: 'updated', sortable: true },
        ]"
        route-query
        @row-click="open"
        @add="router.push('/demo/items/new')"
        @retry="refresh()"
        @filters-change="filters = $event"
      >
        <template #name="{ row }">
          <span
            data-testid="demo-item-name"
            :title="row.name"
          >{{ row.name }}</span>
        </template>
        <template #status="{ row }">
          <ion-badge
            data-testid="demo-item-status"
            :color="row.status === 'done' ? 'success' : 'primary'"
          >
            {{ row.status === 'done' ? $t('demo.status.done') : $t('demo.status.open') }}
          </ion-badge>
        </template>
        <template #lines="{ row }">
          <span data-testid="demo-item-lines">{{ $t('demo.items.lineCount', row.line_count) }}</span>
        </template>
        <template #updated="{ row }">
          <span data-testid="demo-item-updated">{{ formatDateTime(row.updated_at, $i18n.locale, { timeZone: zone }) }}</span>
        </template>
        <template #empty>
          <EmptyState
            data-testid="demo-items-empty"
            icon="cube-outline"
            :heading="table.filtered.value ? $t('demo.items.noResultsHeading') : $t('demo.items.emptyHeading')"
            :message="
              table.filtered.value ? $t('demo.items.noResultsMessage') : canManage ? $t('demo.items.emptyMessage') : undefined
            "
          />
        </template>
      </DataTable>
    </template>
  </AppPage>
</template>
