<script setup lang="ts">
// Inventory → Products (WORKBOOK «Productos», INVENTORY-F01–F05, F08, F09, F11, F13–F15, F20, F29): the live
// `inventory.product.list` in a server-side DataTable — Name, SKU, Price, Stock («—» without stock control) and Status
// (a switch, «Yes»/«No», or «Not configured · Missing tax category», which opens the form; «Sold out» beside it) —,
// search, sort, the filters behind the table's funnel (name, SKU, price and stock ranges, status), 50 a page. «+»,
// the table's «Import» (a CSV or an Excel) and «Download» of the list; per row the sheet, the stock dialogs (physical
// products), edit, «Mark sold out» / «Put back on sale», «Hide from website» / «Show on website» and delete; each only
// for whoever may. Writes come back through the stream; nothing here refetches. A refused row action (the switch,
// delete) is said above the table: no dialog is open then. A product's sheet opens over the list with an address of its
// own, which the table keeps.
import {
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  type DataTableFilters,
  DataTable,
  EmptyState,
  InlineFeedback,
  useConfirm,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { type InputOf, useCommand, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, useSession } from '@erplora/ui/shell';
import { IonBadge, IonButton, IonChip, IonLabel, IonProgressBar, IonToggle } from '@ionic/vue';
import { HubIcon } from '@erplora/ui/shell';
import { computed, onMounted, ref, watch } from 'vue';

import ImportPreviewModal from '../components/ImportPreviewModal.vue';
import ImportReportModal from '../components/ImportReportModal.vue';
import ImportTaxModal from '../components/ImportTaxModal.vue';
import ProductDetailModal from '../components/ProductDetailModal.vue';
import ProductFormModal from '../components/ProductFormModal.vue';
import StockModal, { type StockAction } from '../components/StockModal.vue';
import { useFlagActions } from '../composables/useFlagActions';
import { useProductImport } from '../composables/useProductImport';
import { useT } from '../composables/useT';
import { useUnits } from '../composables/useUnits';
import { amountFilterErrors, formatMoney, formatQuantity, perUnitPrice, useBusinessMoney } from '../lib/format';
import { filterParams, filtersInUse, PRICE_ENDS, PRODUCT_STATUSES, type ProductStatus, quantityFilterErrors } from '../lib/productFilters';
import { useCustomFieldList } from '../../../../base/frontend/lib/custom-field-list';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { readFailed } from '../../../../base/frontend/lib/live-read';
import type { ProductDetailOut, ProductListRow, ProductOut } from '../../../../frontend/generated/operation-types/inventory';

type Product = ProductOut & Partial<Pick<ProductListRow, 'field_values'> & Pick<ProductDetailOut, 'custom_fields'>>;

const { t, locale } = useT();
const business = useBusinessMoney();
const tabs = useAppTabs('inventory');
const session = useSession();
const client = useLiveClient();
const { confirm } = useConfirm();
const { units } = useUnits();

const can = (permission: string) => computed(() => session.can(permission));
const canAdd = can('inventory.add_product');
const canChange = can('inventory.change_product');
const canDelete = can('inventory.delete_product');
const canMove = can('inventory.adjust_stock');
const canImport = computed(() => session.can('inventory.import_product') && session.can('inventory.add_product'));
/** The «Not configured» chip of a row: what it says, also its `title` when a narrow column cuts it to «…». */
const unconfiguredText = computed(() => `${t('inventory.tax.unconfigured')} · ${t('inventory.tax.unconfiguredReason')}`);

/** The business's own fields: searched and filtered with the rest, written in the download, shown in the sheet and the form. */
const own = useCustomFieldList<Product>('inventory.product');

// ── The list ──────────────────────────────────────────────────────────────────────────────────────
/** The table's filters (its funnel), as typed: the price in euros. A filter not in use is absent. The table keeps them
 *  in the address, so a link with `?status=needs_tax_setup` (the till's «N articles cannot be sold») opens filtered. */
const filters = ref<DataTableFilters>({});
const table = useServerTable<NonNullable<InputOf<'inventory.product.list'>['sort']>>({
  operation: 'inventory.product.list',
  sort: 'name',
  filters: () => ({ ...filterParams(filters.value, locale.value, business.value), ...own.params(filters.value) }),
});
// Only the filters that really apply narrow the list (an amount it cannot read does not).
const narrowed = (now: DataTableFilters): boolean => filtersInUse(now, locale.value, business.value) > 0 || !!own.params(now).field_filters;
table.restart({ narrowed: narrowed(filters.value) });
watch(filters, (now) => table.restart({ narrowed: narrowed(now) }));

/** The search, filters and sort of every window of the list; its export and «Analyze» take them too. */
const { data: result, status: listStatus, pending: listPending, error, refresh } = useLiveList('inventory.product.list', () => table.query.value, () => table.windows.value);
const rows = computed(() => result.value?.rows ?? []);
const inactive = computed(() => error.value?.code === 'app_inactive');

/** Under each filter: an end it cannot read (a price, as every amount filter of the Hub says it: hub#1196; a stock
 *  that is no quantity), else what the server refused (a 422 of the list). */
const filterErrors = computed<Record<string, string>>(() => ({
  ...(error.value?.fields ?? {}),
  ...amountFilterErrors(filters.value, PRICE_ENDS, { t, locale: locale.value, money: business.value }),
  ...quantityFilterErrors(filters.value, { t, locale: locale.value }),
}));
/** A refused filter is said under it and the rows stay; any other failure replaces them. */
const tableError = computed(() =>
  readFailed(listStatus.value, error.value, result.value !== undefined) && !Object.keys(error.value?.fields ?? {}).length ? error.value?.message : undefined,
);

const STATUS_LABELS: Record<ProductStatus, string> = {
  active: 'inventory.common.yes',
  inactive: 'inventory.common.no',
  needs_tax_setup: 'inventory.products.filters.unconfigured',
  sold_out: 'inventory.products.soldOut',
};

/** A row carries the «Not configured» chip: its column needs the room to read those words (a switch fits
 *  the common floor). A boolean of its own, so a live refresh keeps the very same columns and the table does not
 *  judge its box again. */
const anyUnconfigured = computed(() => rows.value.some((row) => row.needs_tax_setup));

const columns = computed<DataTableColumn<Product>[]>(() => [
  {
    key: 'name',
    label: t('inventory.common.name'),
    sortable: true,
    identity: { icon: () => 'ion:cube-outline', image: (row) => row.image_url },
    filter: { type: 'text', maxlength: 200 },
  },
  { key: 'sku', label: t('inventory.common.sku'), sortable: true, priority: 5, filter: { type: 'text', maxlength: 64 } },
  {
    key: 'price',
    label: t('inventory.common.price'),
    sortable: true,
    priority: 3,
    align: 'right',
    format: (value, row) => perUnitPrice(formatMoney(Number(value), locale.value, business.value), { price_quantity: row.price_quantity, pricing_unit: row.pricing_unit }, locale.value),
    filter: { type: 'range', amount: true, keys: ['price_min', 'price_max'] },
  },
  // What a price is for, which the price paints after it («/ 100 g»): the download says it in columns of its own.
  { key: 'price_quantity', label: t('inventory.products.priceQuantity'), exportOnly: true },
  { key: 'pricing_unit', label: t('inventory.products.pricingUnit'), exportOnly: true },
  // Stays beside the name on a 360 px phone; the figure itself is never cut.
  {
    key: 'stock',
    label: t('inventory.common.stock'),
    sortable: true,
    priority: 2,
    minWidth: '4.5rem',
    align: 'right',
    cell: 'stock',
    exportKey: 'tracked_stock',
    filter: { type: 'range', amount: true, keys: ['stock_min', 'stock_max'] },
  },
  {
    key: 'status',
    label: t('inventory.common.status'),
    priority: 4,
    align: 'center',
    cell: 'status',
    // The column is as wide as this: its icon, «Sin configurar» or «Not configured» whole and «…» before the reason,
    // which the chip's title carries whole.
    minWidth: anyUnconfigured.value ? '12rem' : undefined,
    filter: { type: 'select', options: PRODUCT_STATUSES.map((value) => ({ value, label: t(STATUS_LABELS[value]) })) },
  },
  // The switch the status paints: the download says it beside the status («Sold out» and «No»).
  { key: 'is_active', label: t('inventory.products.active'), exportOnly: true },
  ...own.columns.value,
]);

const isService = (row: Product): boolean => row.product_type === 'service';
const actions = computed<DataTableAction<Product>[]>(() => [
  // In «⋮»: tapping the row opens the same sheet.
  { id: 'detail', label: t('inventory.products.actions.detail'), icon: 'ion:information-circle-outline', menuOnly: true },
  ...(canMove.value
    ? [
        { id: 'receive', label: t('inventory.products.actions.receive'), icon: 'ion:download-outline', hidden: isService },
        { id: 'count', label: t('inventory.products.actions.count'), icon: 'ion:keypad-outline', hidden: isService },
        // Nothing to write off from an article that does not track its stock (WORKBOOK INVENTORY-F15).
        { id: 'write_off', label: t('inventory.products.actions.writeOff'), icon: 'ion:warning-outline', hidden: (row: Product) => isService(row) || !row.tracks_stock, menuOnly: true },
      ]
    : []),
  ...(canChange.value
    ? [
        { id: 'edit', label: t('inventory.products.actions.edit'), icon: 'ion:create-outline' },
        ...flags.actions.value,
      ]
    : []),
  ...(canDelete.value
    ? [{ id: 'delete', label: t('inventory.products.actions.delete'), icon: 'ion:trash-outline', color: 'danger', menuOnly: true }]
    : []),
]);

// ── Dialogs ───────────────────────────────────────────────────────────────────────────────────────
const flags = useFlagActions();
const formOpen = ref(false);
const editing = ref<Product | null>(null);
const stockOpen = ref(false);
const stockKind = ref<StockAction>('receive');
/** A product as the list shows it now, once it changes (a sale, a count elsewhere), else as it was opened. */
const live = (product: Product | null): Product | null => (product && rows.value.find((row) => row.id === product.id)) ?? product;
/** The product whose sheet is open, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown, open: detailOpen, show: openDetail } = useRecordWindow<Product>({
  rows: () => rows.value,
  read: (id) => client.api.call('inventory.product.get', { id }),
  readError: () => t('inventory.products.loadError'),
});
const detailed = computed(() => live(shown.value));
const stocked = ref<Product | null>(null);
const stockFor = computed(() => live(stocked.value));

function openForm(row: Product | null): void {
  editing.value = row;
  formOpen.value = true;
}

function openStock(kind: StockAction, row: Product | null = detailed.value): void {
  if (!row) return;
  stocked.value = row;
  detailOpen.value = false;
  stockKind.value = kind;
  stockOpen.value = true;
}

const update = useCommand('inventory.product.update');
const remove = useCommand('inventory.product.delete');

/** Bumped per product when the server refuses its switch: a fresh switch shows the saved state again. */
const switchRevision = ref<Record<string, number>>({});

async function setActive(row: Product, active: boolean): Promise<void> {
  try {
    await update.run({ id: row.id, is_active: active });
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : t('inventory.products.updateError'));
    // The switch flipped under the finger; the product did not change: put it back where it was.
    switchRevision.value = { ...switchRevision.value, [row.id]: (switchRevision.value[row.id] ?? 0) + 1 };
  }
}

async function askDelete(row: Product): Promise<void> {
  const yes = await confirm({
    title: t('inventory.products.delete.title'),
    message: t('inventory.products.delete.message', { name: row.name, sku: row.sku }),
    confirmLabel: t('inventory.products.delete.confirm'),
    tone: 'danger',
  });
  if (!yes) return;
  try {
    await remove.run({ id: row.id });
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : t('inventory.products.deleteError'));
  }
}

function onAction(event: DataTableActionEvent<Product>): void {
  const { actionId, row } = event;
  if (flags.run(actionId, row)) return;
  if (actionId === 'detail') openDetail(row);
  else if (actionId === 'receive' || actionId === 'count' || actionId === 'write_off') openStock(actionId, row);
  else if (actionId === 'edit') openForm(row);
  else if (actionId === 'delete') void askDelete(row);
}

/** The business's «Track stock», what a new item follows (best effort: only managers read settings). */
const hubTracksStock = ref(true);
onMounted(() => {
  if (!session.can('inventory.manage_settings')) return;
  client.api.call('inventory.config.get', {}).then(
    (config) => (hubTracksStock.value = config.track_stock),
    () => undefined, // the server decides anyway; the checkbox then shows the factory value
  );
});

// ── Import and export (INVENTORY-F09, F11) ───────────────────────────────────────────────────────
const importer = useProductImport(() => own.of(null));
const reportOpen = ref(false);
watch(importer.phase, (phase) => {
  if (phase === 'done') reportOpen.value = true;
});
watch(importer.error, (message) => {
  if (message) toastError(message);
});
const previewOpen = computed({ get: () => importer.phase.value === 'preview', set: (open) => !open && importer.cancel() });
const taxOpen = computed({ get: () => importer.phase.value === 'tax', set: (open) => !open && importer.cancel() });

async function importFile(file: File): Promise<void> {
  await importer.start(file);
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
      v-if="listStatus === 'reconnecting'"
      tone="warning"
      data-testid="inventory-products-reconnecting"
    >
      {{ $t('inventory.live.reconnecting') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="importer.progress.value"
      tone="info"
      data-testid="inventory-products-import-progress"
    >
      {{ $t('inventory.import.progress', importer.progress.value) }}
      <ion-progress-bar :value="importer.progress.value.total ? importer.progress.value.done / importer.progress.value.total : 0" />
      <template #actions>
        <ion-button
          size="small"
          fill="clear"
          data-testid="inventory-products-import-stop"
          @click="importer.stop()"
        >
          {{ $t('inventory.import.stop') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <InlineFeedback
      v-if="inactive"
      tone="warning"
      data-testid="inventory-products-inactive"
      :heading="$t('inventory.live.appInactive')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="table.search.value"
      v-model:filters="filters"
      v-model:record="record"
      testid="inventory-products"
      fill
      server-side
      :table="table"
      :importable="canImport"
      :importing="importer.phase.value === 'running'"
      searchable
      :filter-fields="own.filterFields.value"
      :filter-errors="filterErrors"
      row-clickable
      :rows="rows"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :columns="columns"
      :actions="actions"
      :addable="canAdd"
      :loading="listPending"
      :error="tableError"
      :search-placeholder="$t('inventory.products.search')"
      :labels="{ add: $t('inventory.products.new'), loadError: $t('inventory.products.loadError'), retry: $t('inventory.live.retry') }"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="openDetail"
      @action="onAction"
      @add="openForm(null)"
      @retry="refresh()"
      @import="importFile"
    >
      <template #stock="{ row }">
        <span data-testid="inventory-product-stock">{{ row.tracked_stock === null ? '—' : formatQuantity(row.tracked_stock, locale) }}</span>
      </template>
      <template #status="{ row }">
        <!-- The chip is the cell's own box, never inside one that clips: the table measures its whole width. -->
        <ion-chip
          v-if="row.needs_tax_setup"
          color="warning"
          class="inventory-products__unconfigured"
          :disabled="!canChange"
          :title="unconfiguredText"
          :data-testid="`inventory-products-unconfigured-${row.id}`"
          @click.stop="canChange && openForm(row)"
        >
          <HubIcon name="ion:alert-circle-outline" />
          <ion-label><span>{{ unconfiguredText }}</span></ion-label>
        </ion-chip>
        <span
          v-else
          class="inventory-products__status"
        >
          <ion-toggle
            v-if="canChange"
            :key="`${row.id}-${switchRevision[row.id] ?? 0}`"
            color="success"
            :aria-label="$t('inventory.products.active')"
            :model-value="row.is_active"
            :data-testid="`inventory-products-active-${row.id}`"
            @click.stop
            @update:model-value="setActive(row, !!$event)"
          />
          <span
            v-else
            :data-testid="`inventory-products-active-text-${row.id}`"
          >{{ row.is_active ? $t('inventory.common.yes') : $t('inventory.common.no') }}</span>
          <!-- Beside the switch, or under it when the column is narrow: never squeezing it. -->
          <ion-badge
            v-if="row.is_sold_out"
            color="danger"
            :data-testid="`inventory-products-sold-out-${row.id}`"
          >
            {{ $t('inventory.products.soldOut') }}
          </ion-badge>
        </span>
        <ion-badge
          v-if="row.needs_tax_setup && row.is_sold_out"
          color="danger"
          class="inventory-products__sold-out"
          :data-testid="`inventory-products-sold-out-${row.id}`"
        >
          {{ $t('inventory.products.soldOut') }}
        </ion-badge>
      </template>
      <template #empty>
        <EmptyState
          data-testid="inventory-products-empty"
          icon="cube-outline"
          :heading="table.filtered.value ? $t('inventory.products.noResults') : $t('inventory.products.empty')"
          :message="!table.filtered.value && canAdd ? $t('inventory.products.emptyMessage') : undefined"
        />
      </template>
    </DataTable>

    <ProductFormModal
      v-if="canAdd || canChange"
      v-model:open="formOpen"
      :product="editing"
      :units="units"
      :hub-tracks-stock="hubTracksStock"
      :custom-fields="own.of(editing)"
    />
    <ProductDetailModal
      v-model:open="detailOpen"
      :product="detailed"
      :custom-fields="own.of(detailed)"
      @stock="openStock"
    />
    <StockModal
      v-if="canMove"
      v-model:open="stockOpen"
      :kind="stockKind"
      :product="stockFor"
      :units="units"
    />
    <ImportPreviewModal
      v-model:open="previewOpen"
      :table="importer.table.value"
      :mapping="importer.mapping.value"
      :required-mapped="importer.requiredMapped.value"
      :rehearsal="importer.rehearsal.value"
      :pending="importer.busy.value"
      :custom-fields="own.of(null)"
      @set-mapping="importer.setMapping"
      @confirm="importer.confirm()"
      @cancel="importer.cancel()"
    />
    <ImportTaxModal
      v-model:open="taxOpen"
      :unresolved="importer.unresolved.value"
      :pending="importer.busy.value"
      @set-choice="importer.setChoice"
      @confirm="importer.confirmTax()"
      @cancel="importer.cancel()"
    />
    <ImportReportModal
      v-model:open="reportOpen"
      :report="importer.report.value"
    />
  </AppPage>
</template>

<style scoped>
.inventory-products__status {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  vertical-align: middle;
}

/* A block on one line, not Ionic's flex box (where a text never ends in «…»): it shrinks with a narrow column,
   its icon first and always in sight and its text ending in «…»; its `scrollWidth` stays its whole width, which
   the table gives its column while the row has room. Its line is the chip's 32px (the shell leaves it no padding
   on top and below), so icon and text sit in its middle as Ionic's centred flex box had them. */
.inventory-products__unconfigured {
  display: inline-block;
  max-width: 100%;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 32px;
  cursor: pointer;
}

.inventory-products__unconfigured ion-label {
  display: inline;
}

.inventory-products__unconfigured ion-icon {
  vertical-align: middle;
}

.inventory-products__sold-out {
  flex-shrink: 0;
  margin-inline-start: 8px;
  vertical-align: middle;
}
</style>
