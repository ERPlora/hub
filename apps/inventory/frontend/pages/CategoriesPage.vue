<script setup lang="ts">
// Inventory → Categories (WORKBOOK «Categorías», INVENTORY-F06/F07/F10/F11/F37), the old
// `erp-inventory-categories`: the live `inventory.category.list` in a server-side DataTable — Name,
// Slug and Products (active ones) —, 25 a page in the till's order. «+», a row or «Edit» open the form
// (CategoryFormModal); «Delete» says what will happen and unlinks; the sort button opens the
// sort-categories window (CategoryReorderModal); the table's «Import» of a CSV or an Excel (calls of at
// most 100 rows, then «Import result») and «Download» of the list. Writes come back through the stream:
// nothing here refetches. A category opens in a window over the list with an address of its own, which the table keeps.
import {
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  DataTable,
  EmptyState,
  InlineFeedback,
  useConfirm,
  useRecordWindow,
} from '@erplora/ui/components';
import { type InputOf, type OutputOf, useCommand, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastError, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref } from 'vue';

import CategoryFormModal from '../components/CategoryFormModal.vue';
import CategoryReorderModal from '../components/CategoryReorderModal.vue';
import ImportReportModal from '../components/ImportReportModal.vue';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { useT } from '../composables/useT';
import { CATEGORY_IMPORT_ALIASES, guessMapping, mapRow } from '../lib/import-mapping';
import { addReport, chunk, emptyReport, failRows, type ImportReport } from '../lib/import-report';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { type FileTable, readTableFile } from '../../../../base/frontend/lib/table-file';

type Category = OutputOf<'inventory.category.list'>['rows'][number];

const { t } = useT();
const tabs = useAppTabs('inventory');
const session = useSession();
const client = useLiveClient();
const { confirm } = useConfirm();

const canAdd = computed(() => session.can('inventory.add_category'));
const canChange = computed(() => session.can('inventory.change_category'));
const canDelete = computed(() => session.can('inventory.delete_category'));

const table = useServerTable<NonNullable<InputOf<'inventory.category.list'>['sort']>>({ sort: 'order', pageSize: 25 });
const { data: result, status, error, refresh } = useLiveList('inventory.category.list', () => table.query.value, () => table.windows.value);
table.followResult(result);

const inactive = computed(() => error.value?.code === 'app_inactive');
/** A refused row action or import: no dialog is open, so it is said above the table. */

/** The category open in its window, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: editing, open: formOpen, show: openForm, create } = useRecordWindow<Category>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('inventory.category.get', { id }),
  readError: () => t('inventory.categories.loadError'),
  allowed: () => canChange.value,
});
const reorderOpen = ref(false);

const remove = useCommand('inventory.category.delete');

async function askDelete(row: Category): Promise<void> {
  const yes = await confirm({
    title: t('inventory.categories.delete.title'),
    message: t('inventory.categories.delete.message', { name: row.name, n: row.product_count }),
    confirmLabel: t('inventory.categories.delete.confirm'),
    tone: 'danger',
  });
  if (!yes) return;
  try {
    await remove.run({ id: row.id });
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : t('inventory.categories.delete.error'));
  }
}

function onAction(event: DataTableActionEvent<Category>): void {
  if (event.actionId === 'edit') openForm(event.row);
  else if (event.actionId === 'delete') void askDelete(event.row);
}

const actions = computed<DataTableAction<Category>[]>(() => [
  ...(canChange.value ? [{ id: 'edit', label: t('inventory.products.actions.edit'), icon: 'ion:create-outline' }] : []),
  ...(canDelete.value ? [{ id: 'delete', label: t('inventory.products.actions.delete'), icon: 'ion:trash-outline', color: 'danger' }] : []),
]);

const columns = computed<DataTableColumn<Category>[]>(() => [
  { key: 'name', label: t('inventory.categories.columns.name'), sortable: true },
  { key: 'slug', label: t('inventory.categories.columns.slug'), sortable: true, priority: 3 },
  { key: 'product_count', label: t('inventory.categories.columns.products'), sortable: true, priority: 2, align: 'right', minWidth: '5rem' },
]);

// ── Import and export (INVENTORY-F10, F11) ───────────────────────────────────────────────────────
const busy = ref(false);
const report = ref<ImportReport | null>(null);
const reportOpen = ref(false);

async function importFile(file: File): Promise<void> {
  let read: FileTable;
  try {
    read = await readTableFile(file);
  } catch {
    toastError(t('inventory.import.readError'));
    return;
  }
  const { headers, rows } = read;
  if (rows.length === 0) {
    toastError(t('inventory.import.emptyFile'));
    return;
  }
  const mapping = guessMapping(headers, CATEGORY_IMPORT_ALIASES);
  const mapped = rows.map((row) => ({ name: '', slug: '', tax_category_key: '', ...mapRow(row.values, mapping), line: row.line }));
  busy.value = true;
  let done = emptyReport();
  try {
    for (const part of chunk(mapped)) {
      try {
        done = addReport(done, await client.api.call('inventory.category.bulk_create', { rows: part }));
      } catch (failure) {
        const reason = t('inventory.import.chunkFailed', { reason: failure instanceof Error ? failure.message : String(failure) });
        done = failRows(done, part.map((row) => ({ line: row.line, key: row.name, reason })));
      }
    }
  } finally {
    busy.value = false;
  }
  report.value = done;
  reportOpen.value = true;
}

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
      data-testid="inventory-categories-reconnecting"
    >
      {{ $t('inventory.live.reconnecting') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="inactive"
      tone="warning"
      data-testid="inventory-categories-inactive"
      :heading="$t('inventory.live.appInactive')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="table.search.value"
      v-model:record="record"
      testid="inventory-categories"
      :list-query="{ operation: 'inventory.category.list', params: { ...table.query.value } }"
      :importable="canAdd"
      :importing="busy"
      fill
      server-side
      searchable
      :row-clickable="canChange"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :columns="columns"
      :actions="actions"
      :addable="canAdd"
      :loading="status === 'loading'"
      :error="status === 'error' ? error?.message : undefined"
      :search-placeholder="$t('inventory.categories.search')"
      :labels="{ add: $t('inventory.categories.new'), loadError: $t('inventory.categories.loadError'), retry: $t('inventory.live.retry') }"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="canChange && openForm($event)"
      @action="onAction"
      @add="create()"
      @retry="refresh()"
      @import="importFile"
    >
      <template #toolbar>
        <ion-button
          v-if="canChange && (result?.total ?? 0) >= 2"
          fill="clear"
          size="small"
          data-testid="inventory-categories-reorder"
          :aria-label="$t('inventory.categories.reorder.title')"
          :title="$t('inventory.categories.reorder.title')"
          @click="reorderOpen = true"
        >
          <HubIcon
            slot="icon-only"
            name="ion:swap-vertical-outline"
          />
        </ion-button>
      </template>
      <template #empty>
        <EmptyState
          data-testid="inventory-categories-empty"
          icon="file-tray-outline"
          :heading="table.filtered.value ? $t('inventory.categories.noResults') : $t('inventory.categories.empty')"
        />
      </template>
    </DataTable>
    <CategoryFormModal
      v-if="canAdd || canChange"
      v-model:open="formOpen"
      :category="editing"
    />
    <CategoryReorderModal
      v-if="canChange"
      v-model:open="reorderOpen"
    />
    <ImportReportModal
      v-model:open="reportOpen"
      :report="report"
    />
  </AppPage>
</template>
