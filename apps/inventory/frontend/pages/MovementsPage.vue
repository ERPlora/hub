<script setup lang="ts">
// Inventory → Movements (WORKBOOK «Movimientos», INVENTORY-F16), the old `erp-inventory-movements`:
// the stock ledger, never edited, live (`inventory.movement.list`) in a server-side DataTable — Date,
// Name, SKU, Type, Quantity with its sign, Balance, Reason and Reference —, most recent first, 50 a
// page, search, the table's filters by Type and Reference and sort by Date, Type, Quantity or Balance.
// Every movement made anywhere (a reception, a count, a sale) re-runs the query on the server.
import { type DataTableColumn, type DataTableFilters, DataTable, InlineFeedback } from '@erplora/ui/components';
import type { InputOf, OutputOf } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { computed, ref, watch } from 'vue';

import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { useT } from '../composables/useT';
import { formatQuantity, formatShortDateTime, formatSignedQuantity } from '../lib/format';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

type Row = OutputOf<'inventory.movement.list'>['rows'][number];
type MovementType = Row['movement_type'];

const TYPES: MovementType[] = ['initial', 'reception', 'sale', 'void', 'count', 'write_off', 'refund'];

const { t, locale } = useT();
const tabs = useAppTabs('inventory');

const table = useServerTable<NonNullable<InputOf<'inventory.movement.list'>['sort']>>({ sort: '-created_at' });
/** The table's filters (its funnel): a filter not in use is absent. */
const filters = ref<DataTableFilters>({});
watch(filters, (now) => table.restart({ narrowed: Object.keys(now).length > 0 }));

const listParams = () => {
  const { movement_type: type, reference } = filters.value;
  return {
    ...(type ? { movement_type: type as MovementType } : {}),
    ...(reference?.trim() ? { reference: reference.trim() } : {}),
    ...table.query.value,
  };
};
const { data: result, status, error, refresh } = useLiveList('inventory.movement.list', listParams, () => table.windows.value);
table.followResult(result);

const inactive = computed(() => error.value?.code === 'app_inactive');

const TYPE_KEYS: Record<MovementType, string> = {
  initial: 'inventory.movements.types.initial',
  reception: 'inventory.movements.types.reception',
  sale: 'inventory.movements.types.sale',
  void: 'inventory.movements.types.void',
  count: 'inventory.movements.types.count',
  write_off: 'inventory.movements.types.write_off',
  refund: 'inventory.movements.types.refund',
};
const typeLabel = (type: MovementType): string => t(TYPE_KEYS[type]);

const columns = computed<DataTableColumn<Row>[]>(() => [
  {
    key: 'created_at',
    label: t('inventory.movements.columns.date'),
    sortable: true,
    // The short date keeps the time of day on a tablet.
    minWidth: '8.5rem',
    format: (value) => formatShortDateTime(String(value), locale.value),
  },
  { key: 'product_name', label: t('inventory.movements.columns.name'), priority: 2 },
  { key: 'sku', label: t('inventory.movements.columns.sku'), priority: 8, minWidth: '4.5rem' },
  {
    key: 'movement_type',
    label: t('inventory.movements.columns.type'),
    sortable: true,
    priority: 4,
    cell: 'type',
    filter: { type: 'select', options: TYPES.map((type) => ({ value: type, label: typeLabel(type) })) },
  },
  {
    key: 'qty',
    label: t('inventory.movements.columns.qty'),
    sortable: true,
    priority: 3,
    align: 'right',
    minWidth: '5rem',
    format: (value) => formatSignedQuantity(String(value), locale.value),
  },
  {
    key: 'stock_after',
    label: t('inventory.movements.columns.balance'),
    sortable: true,
    priority: 5,
    align: 'right',
    minWidth: '4.75rem',
    format: (value) => formatQuantity(String(value), locale.value),
  },
  { key: 'reason', label: t('inventory.movements.columns.reason'), priority: 7, minWidth: '3.25rem' },
  // INVENTORY-F16: a sale reads as the number on its ticket or invoice (the server's label), never as its id.
  // Wide enough for a whole ticket number (TICKET-2026-000001); the reason leaves the table first.
  {
    key: 'reference_label',
    label: t('inventory.movements.columns.reference'),
    priority: 6,
    minWidth: '8.5rem',
    // As long as the list takes it.
    filter: { type: 'text', key: 'reference', maxlength: 200 },
  },
]);
</script>

<template>
  <AppPage
    :title="$t('inventory.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('inventory.tabs.label')"
  >
    <InlineFeedback
      v-if="status === 'reconnecting'"
      tone="warning"
      data-testid="inventory-movements-reconnecting"
    >
      {{ $t('inventory.live.reconnecting') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="inactive"
      tone="warning"
      data-testid="inventory-movements-inactive"
      :heading="$t('inventory.live.appInactive')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="table.search.value"
      v-model:filters="filters"
      testid="inventory-movements"
      :list-query="{ operation: 'inventory.movement.list', params: listParams() }"
      fill
      server-side
      searchable
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :columns="columns"
      :loading="status === 'loading'"
      :error="status === 'error' ? error?.message : undefined"
      :search-placeholder="$t('inventory.movements.search')"
      :empty-message="table.filtered.value ? $t('inventory.movements.noMatches') : $t('inventory.movements.empty')"
      :labels="{ loadError: $t('inventory.movements.loadError'), retry: $t('inventory.live.retry') }"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @retry="refresh()"
    >
      <template #type="{ row }">
        <span data-testid="inventory-movement-type">{{ typeLabel(row.movement_type) }}</span>
      </template>
    </DataTable>
  </AppPage>
</template>
