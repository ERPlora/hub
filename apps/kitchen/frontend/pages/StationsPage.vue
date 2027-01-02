<script setup lang="ts">
// Kitchen → Stations (WORKBOOK «Pantallas · Estaciones»; KITCHEN-F01 to F04), live (`kitchen.station.list`): a
// single table of the stations — Station (with its colour), Receives (its categories by name and how many single
// products), Destination, Printer (the function and, if chosen, the printer), In progress (its dishes to cook) and
// Active —, «Search station…», «Add station»; per row Edit (also a tap on the row; its window, at an address of its own
// that the table keeps, chooses what the station receives) and Delete (asks first; a refusal shows in the dialog). The actions only for whoever runs the
// stations (`kitchen.manage_station`).
import { ConfirmDialog, DataTable, type DataTableAction, type DataTableColumn, EmptyState, useLiveList, useRecordWindow, useServerTable } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import StationFormModal from '../components/StationFormModal.vue';
import { useLocale, useT } from '../composables/useT';
import { joinList } from '../lib/format';
import type { StationListIn, StationOut } from '../../../../frontend/generated/operation-types/kitchen';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('kitchen');

const session = useSession();
const t = useT();
const locale = useLocale();
const canManage = computed(() => session.can('kitchen.manage_station'));

const table = useServerTable<NonNullable<StationListIn['sort']>>({ sort: 'sort_order' });
const { data: result, status, pending, error, refresh } = useLiveList('kitchen.station.list', () => table.query.value, () => table.windows.value);
const blocked = computed(() => blockingError(error.value));

/** Its categories by name and how many single products, as one list («Fish, Burgers and 1 product»); «—» for none. */
function receives(station: StationOut): string {
  const products = station.product_count ? [t('kitchen.stations.receivesProducts', { n: station.product_count })] : [];
  const parts = [...station.category_names, ...products];
  return parts.length ? joinList(parts, locale.value) : '—';
}

const columns = computed<DataTableColumn<StationOut>[]>(() => [
  { key: 'name', label: t('kitchen.stations.columns.name'), sortable: true, cell: 'name' },
  // Beside the name, as the list reads, but the first column to hide when it does not fit.
  { key: 'receives', label: t('kitchen.stations.columns.receives'), priority: 5, format: (_, s) => receives(s) },
  { key: 'destination', label: t('kitchen.stations.columns.destination'), priority: 3, format: (_, s) => t(`kitchen.destination.${s.destination}`) },
  {
    key: 'printer_usage',
    label: t('kitchen.stations.columns.printer'),
    priority: 4,
    format: (_, s) => [t(`kitchen.printerUsage.${s.printer_usage}`), s.printer_name].filter(Boolean).join(' · '),
  },
  { key: 'in_progress', label: t('kitchen.stations.columns.inProgress'), sortable: true, align: 'right', priority: 1 },
  { key: 'is_active', label: t('kitchen.stations.columns.active'), priority: 2, format: (_, s) => (s.is_active ? t('kitchen.yes') : t('kitchen.no')) },
]);

const stationActions = computed<DataTableAction<StationOut>[]>(() =>
  canManage.value
    ? [
        { id: 'edit', label: t('kitchen.stations.actions.edit'), icon: 'create-outline' },
        { id: 'delete', label: t('kitchen.stations.actions.delete'), icon: 'trash-outline', color: 'danger', menuOnly: true },
      ]
    : [],
);

const client = useLiveClient();
/** The station open in its window, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: editing, open: formOpen, show: edit, create } = useRecordWindow<StationOut>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('kitchen.station.get', { station_id: id }),
  readError: () => t('kitchen.stations.loadError'),
  allowed: () => canManage.value,
});

const target = ref<StationOut | null>(null);
const deleteOpen = ref(false);
const removal = useCommand('kitchen.station.delete');

function onStationAction({ actionId, row }: { actionId: string; row: StationOut }): void {
  if (actionId === 'edit') edit(row);
  if (actionId === 'delete') {
    target.value = row;
    removal.error.value = null;
    deleteOpen.value = true;
  }
}

async function confirmDelete(): Promise<void> {
  if (!target.value) return;
  try {
    await removal.run({ station_id: target.value.id });
  } catch {
    return; // The dialog says why.
  }
  deleteOpen.value = false;
}
</script>

<template>
  <AppPage
    :title="$t('kitchen.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('kitchen.tabs.label')"
  >
    <PageNotices
      testid="kitchen-stations"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:record="record"
      testid="kitchen-stations"
      fill
      server-side
      searchable
      :row-clickable="canManage"
      :title="$t('kitchen.stations.title')"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('kitchen.stations.entity.one'), many: $t('kitchen.stations.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) && !blocked ? $t('kitchen.stations.loadError') : undefined"
      :actions="stationActions"
      :primary-action="canManage ? { label: $t('kitchen.stations.add'), icon: 'add-outline' } : undefined"
      :search-placeholder="$t('kitchen.stations.search')"
      :labels="{ loadError: $t('kitchen.stations.loadError'), retry: $t('kitchen.live.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @action="onStationAction"
      @row-click="edit"
      @primary-action="create()"
      @retry="refresh()"
    >
      <template #name="{ row }">
        <span class="kitchen-stations__name">
          <i
            class="kitchen-stations__dot"
            :style="{ background: row.color }"
          />{{ row.name }}
        </span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="kitchen-stations-empty"
          icon="layers-outline"
          :heading="table.filtered.value ? $t('kitchen.noResults') : $t('kitchen.stations.empty')"
          :message="table.filtered.value ? $t('kitchen.noResultsMessage') : $t('kitchen.stations.emptyMessage')"
        />
      </template>
    </DataTable>

    <StationFormModal
      v-model:open="formOpen"
      :station="editing"
    />
    <ConfirmDialog
      v-model:open="deleteOpen"
      testid="kitchen-stations-delete"
      tone="danger"
      :title="t('kitchen.stations.delete.title', { name: target?.name ?? '' })"
      :message="t('kitchen.stations.delete.message')"
      :confirm-label="t('kitchen.stations.delete.confirm')"
      :cancel-label="t('kitchen.cancel')"
      :pending="removal.pending.value"
      :error="removal.error.value"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
    />
  </AppPage>
</template>

<style scoped>
.kitchen-stations__name {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 600;
}
.kitchen-stations__dot {
  /* A flex item that never shrinks: a long name in a narrow column must not squeeze the colour away. */
  flex: none;
  display: inline-block;
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
}
</style>
