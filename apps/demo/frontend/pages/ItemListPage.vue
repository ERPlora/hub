<script setup lang="ts">
// Demo items (DEMO-F01, F05, F06): the live list of `demo.item.list` in a server-side DataTable —
// search, status filter (behind the table's funnel), sort, page and page size are the server's — with
// every state of the screen, the «Updated» column (shared formatter) and, for whoever can manage,
// the live figures above it.
// Nothing here refetches: a write anywhere in this business re-runs the queries on the server and
// the new results arrive through the stream. The table's state is the shared `useServerPage`: a phone grows one live
// window from the first row at the end of the list, never past the server's longest page.
import { DataTable, EmptyState, formatDateTime, InlineFeedback } from '@erplora/ui/components';
import { type InputOf, type OutputOf, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonBadge } from '@ionic/vue';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import ItemStats from '../components/ItemStats.vue';
import { stepBackWhenEmptied } from '../../../../base/frontend/lib/emptied-page';
import { useServerPage } from '../../../../base/frontend/lib/server-page';

type Row = OutputOf<'demo.item.list'>['rows'][number];
type Sort = NonNullable<InputOf<'demo.item.list'>['sort']>;

const PAGE_SIZES = [10, 25, 50, 100];

const router = useRouter();
const session = useSession();
const canManage = computed(() => session.can('demo.manage'));

const table = useServerPage<Sort>({ sort: 'updated_at', dir: 'desc' });
/** The status filter lives behind the table's funnel (the `status` column's filter); one the query does not know is
 *  «All». */
const statusFilter = computed(() => {
  const chosen = table.filters.value.status;
  return chosen === 'open' || chosen === 'done' ? chosen : undefined;
});
const tableFilters = computed((): Record<string, string> => (statusFilter.value ? { status: statusFilter.value } : {}));
const filtered = computed(() => table.words.value !== '' || statusFilter.value !== undefined);

/** What the list is asked for, without its page: also the query the table's «Download» and «Analyze» read. */
const query = computed((): Omit<InputOf<'demo.item.list'>, 'limit' | 'offset'> => ({
  ...(table.words.value ? { search: table.words.value } : {}),
  ...(statusFilter.value ? { status: statusFilter.value } : {}),
  sort: table.sort.value,
  dir: table.dir.value,
}));

const {
  data: result,
  status,
  error,
  refresh,
} = useLive('demo.item.list', () => ({ ...query.value, ...table.window.value }));
stepBackWhenEmptied(result, table.pageSize, table.goToPage);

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
        :list-query="{ operation: 'demo.item.list', params: query }"
        searchable
        fill
        :filters="tableFilters"
        row-clickable
        :rows="result?.rows ?? []"
        :total="result?.total ?? 0"
        :page="table.page.value"
        :page-size="table.pageSize.value"
        :page-size-options="PAGE_SIZES"
        :max-window="table.max"
        :sort="table.sort.value"
        :sort-dir="table.dir.value"
        :loading="status === 'loading'"
        :error="status === 'error' ? error?.message : undefined"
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
        @page-change="table.goToPage"
        @load-more="table.loadMore"
        @page-size-change="table.setPageSize"
        @sort-change="table.setSort"
        @row-click="open"
        @add="router.push('/demo/items/new')"
        @retry="refresh()"
        @filters-change="table.setFilters"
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
          <span data-testid="demo-item-updated">{{ formatDateTime(row.updated_at, $i18n.locale) }}</span>
        </template>
        <template #empty>
          <EmptyState
            data-testid="demo-items-empty"
            icon="cube-outline"
            :heading="filtered ? $t('demo.items.noResultsHeading') : $t('demo.items.emptyHeading')"
            :message="
              filtered ? $t('demo.items.noResultsMessage') : canManage ? $t('demo.items.emptyMessage') : undefined
            "
          />
        </template>
      </DataTable>
    </template>
  </AppPage>
</template>
