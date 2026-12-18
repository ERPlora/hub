<script setup lang="ts">
// Tips → Tips (TIP-F03 to TIP-F06; WORKBOOK «Pantallas · Propinas»): the tips of the period — «Today» to begin with,
// «7 days» or «30 days», counted back from the hub's business day — live and newest first (`tip.tip.list`) in a
// server-side DataTable: Date, Sale («To the pool» for the jar's), For («Unassigned» for nobody's), Payment method,
// Amount and Status; «Search sale or person…», filters by person, payment and status, 50 a page.
// «Record tip» records one of a sale or to the pool; an active tip offers «Adjust» and «Void». What changes comes back
// through the stream by itself.
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  formatDateTime,
  StatusPill,
} from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, reactive, ref, shallowRef } from 'vue';

import ListNotices, { blockingError } from '../../../sale/frontend/components/backoffice/ListNotices.vue';
import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import { formatMoney } from '../../../sale/frontend/lib/format';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import PeriodSelect from '../components/PeriodSelect.vue';
import TipAdjustModal from '../components/TipAdjustModal.vue';
import TipFormModal from '../components/TipFormModal.vue';
import TipVoidModal from '../components/TipVoidModal.vue';
import { usePeriod } from '../composables/usePeriod';
import { teamFilter } from '../lib/team';
import type { MethodType, TipListIn, TipOut, TipStatus } from '../operations';

const METHOD_TYPES: readonly MethodType[] = ['cash', 'card', 'transfer', 'other'];
const STATUSES: readonly TipStatus[] = ['active', 'voided'];
/** The longest search the list takes (`TipListIn.search`). */
const MAX_SEARCH = 120;

const tabs = useAppTabs('tip');
const session = useSession();
const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const zone = useBusinessZone();
const client = useLiveClient();
const canAdd = computed(() => session.can('tip.add_tip'));
const canManage = computed(() => session.can('tip.manage'));

const { period, bounds, pick } = usePeriod();

/** The table's filters as the list takes them: a filter not in use is absent. */
const filters = ref<DataTableFilters>({});
const filterQuery = computed<Partial<TipListIn>>(() => {
  const { member_id, method_type, status } = filters.value as Record<string, string | undefined>;
  return {
    ...(member_id ? { member_id } : {}),
    ...(method_type ? { method_type: method_type as MethodType } : {}),
    ...(status ? { status: status as TipStatus } : {}),
  };
});

const table = useServerTable({
  sort: '-created_at',
  sortForm: 'split',
  maxSearch: MAX_SEARCH,
  filters: () => ({ ...bounds.value, ...filterQuery.value }),
  narrowed: () => Object.keys(filterQuery.value).length > 0,
});
const { data: result, status, error, refresh } = useLiveList('tip.tip.list', () => table.query.value as TipListIn, () => table.windows.value);
table.followResult(result);
const blocked = computed(() => blockingError(error.value));
const tableError = computed(() => (status.value === 'error' ? error.value?.message : undefined));

/** The names of the people «For» offered: the one the list is filtered by is named in a download's heading. */
const teamNames = reactive<Record<string, string>>({});
const findTeam = teamFilter(client, teamNames);
function selectedMember(): { selected?: { value: string; label: string } } {
  const value = filters.value.member_id;
  return value && teamNames[value] ? { selected: { value, label: teamNames[value] } } : {};
}
const saleOf = (row: TipOut): string => (row.pool ? t('tip.list.pool') : row.sale_number);

const columns = computed<DataTableColumn<TipOut>[]>(() => [
  {
    key: 'created_at',
    label: t('tip.list.columns.date'),
    // The date with its time, whole.
    minWidth: '8.5rem',
    sortable: true,
    format: (_, row) => formatDateTime(row.created_at, locale.value, { timeZone: zone.value }),
  },
  {
    key: 'sale_number',
    label: t('tip.list.columns.sale'),
    priority: 5,
    format: (_, row) => saleOf(row),
    exportOptions: [{ value: '', label: t('tip.list.pool') }],
  },
  {
    key: 'member_name',
    label: t('tip.list.columns.for'),
    priority: 3,
    sortable: true,
    format: (_, row) => row.member_name || t('tip.list.unassigned'),
    exportOptions: [{ value: '', label: t('tip.list.unassigned') }],
    filter: { type: 'lookup', key: 'member_id', load: findTeam, ...selectedMember() },
  },
  {
    key: 'method_name',
    label: t('tip.list.columns.method'),
    priority: 6,
    filter: { type: 'select', key: 'method_type', options: METHOD_TYPES.map((value) => ({ value, label: t(`tip.list.methodTypes.${value}`) })) },
  },
  {
    key: 'amount',
    label: t('tip.list.columns.amount'),
    priority: 2,
    align: 'right',
    minWidth: '4.5rem',
    sortable: true,
    format: (_, row) => formatMoney(row.amount, locale.value, money.value),
  },
  {
    key: 'status',
    label: t('tip.list.columns.status'),
    priority: 4,
    cell: 'status',
    sortable: true,
    format: (_, row) => t(`tip.list.status.${row.status}`),
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`tip.list.status.${value}`) })) },
  },
]);

const voided = (row: TipOut): boolean => row.status === 'voided';
const actions = computed<DataTableAction<TipOut>[]>(() =>
  canManage.value
    ? [
        { id: 'adjust', label: t('tip.list.actions.adjust'), icon: 'ion:create-outline', hidden: voided },
        { id: 'void', label: t('tip.list.actions.void'), icon: 'ion:ban-outline', color: 'danger', hidden: voided },
      ]
    : [],
);

const recording = ref(false);
const adjusting = ref(false);
const voiding = ref(false);
const chosen = shallowRef<TipOut | null>(null);

function onAction({ actionId, row }: { actionId: string; row: TipOut }): void {
  if (!canManage.value || voided(row)) return;
  chosen.value = row;
  if (actionId === 'adjust') adjusting.value = true;
  else if (actionId === 'void') voiding.value = true;
}
</script>

<template>
  <AppPage
    :title="$t('tip.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('tip.tabs.label')"
  >
    <ListNotices
      testid="tip-list"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      testid="tip-list"
      fill
      server-side
      :list-query="{ operation: 'tip.tip.list', params: { ...table.query.value } }"
      searchable
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('tip.list.entity.one'), many: $t('tip.list.entity.many') }"
      :loading="status === 'loading'"
      :error="tableError"
      :addable="canAdd"
      :actions="actions"
      :search-placeholder="$t('tip.list.search')"
      :labels="{ add: $t('tip.list.add'), loading: $t('tip.list.loading'), loadError: $t('tip.list.loadError'), retry: $t('sale.live.retry') }"
      :columns="columns"
      route-query
      @update:filters="filters = $event"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @add="recording = true"
      @action="onAction"
      @retry="refresh()"
    >
      <template #toolbar>
        <PeriodSelect
          testid="tip-list-period"
          :value="period"
          @pick="pick"
        />
      </template>
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="row.status === 'active' ? 'success' : 'neutral'"
          :label="$t(`tip.list.status.${row.status}`)"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="tip-list-empty"
          icon="wallet-outline"
          :heading="table.filtered.value ? $t('tip.list.noResults') : $t('tip.list.empty')"
          :message="table.filtered.value ? $t('tip.list.noResultsMessage') : $t('tip.list.emptyMessage')"
        />
      </template>
    </DataTable>
    <TipFormModal v-model:open="recording" />
    <TipAdjustModal
      v-model:open="adjusting"
      :tip="chosen"
    />
    <TipVoidModal
      v-model:open="voiding"
      :tip="chosen"
    />
  </AppPage>
</template>
