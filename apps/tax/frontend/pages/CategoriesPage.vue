<script setup lang="ts">
// Taxes → Categories (TAX-F01, F02, F20, F21): the live `tax.category.list` in a server-side DataTable — Name,
// Key, Description, Origin («System» or «Custom»), Active and the rate in force today in the
// business's country —, search, Status (Active to begin with · Deactivated · All), column filters behind the table's
// funnel, sort by any column, 50 a page sorted by key. For whoever can manage: «+» opens «New tax category», and a
// category of the business's own offers «Edit» (its form window), «Deactivate» (confirmed) or,
// once deactivated, «Restore». Every change comes back through the stream (no refetch).
import {
  ConfirmDialog,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  DataTable,
  EmptyState,
} from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { AppPage, HubIcon, useSession } from '@erplora/ui/shell';
import { computed, ref, watch } from 'vue';

import CategoryFormModal from '../components/CategoryFormModal.vue';
import PageNotices from '../components/PageNotices.vue';
import SetupNotice from '../components/SetupNotice.vue';
import StatusSelect from '../components/StatusSelect.vue';
import { useActiveSwitch } from '../composables/useActiveSwitch';
import { useListErrors } from '../composables/useListErrors';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useServerTable } from '../../../../base/frontend/lib/server-table';
import { useLocale, useT } from '../composables/useT';
import { formatPercent } from '../lib/format';
import { chargesNoTax } from '../lib/rules';
import type { CategoryListIn, CategoryOut, CategoryRowOut } from '../operations/categories';
import type { StatusFilter } from '../operations/fields';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

const tabs = useAppTabs('tax');

const session = useSession();
const canManage = computed(() => session.can('tax.manage'));
const t = useT();
const locale = useLocale();

const table = useServerTable({ sort: 'key', sortForm: 'split', maxSearch: 120 });
const categoryStatus = ref<StatusFilter>('active');
/** The table's filters (its funnel; Status is apart): a filter not in use is absent. */
const filters = ref<DataTableFilters>({});
watch([filters, categoryStatus], ([now, state]) => table.restart({ narrowed: Object.keys(now).length > 0 || state !== 'active' }));

/** The filters as the query takes them: Origin is a yes/no. */
function filterParams(values: DataTableFilters): Partial<CategoryListIn> {
  const { is_system: origin, ...text } = values;
  return { ...text, ...(origin ? { is_system: origin === 'true' } : {}) };
}

/** Status goes to the server only when it is not the active ones, which the server lists without it. */
const statusParam = (): Partial<CategoryListIn> => (categoryStatus.value === 'active' ? {} : { status: categoryStatus.value });
const listParams = () => ({ ...filterParams(filters.value), ...statusParam(), ...table.query.value }) as CategoryListIn;
const { data: result, status, error, refresh } = useLiveList('tax.category.list', listParams, () => table.windows.value);
table.followResult(result);

const { blocked, filterErrors, tableError } = useListErrors(error, status);

/** «21.00%» («21,00 %») in force today; a class without tax says its class; no rule, «—». */
function rateToday(row: CategoryRowOut): string {
  if (row.rate_pct === null) return '—';
  return chargesNoTax(row.operation_class) ? t(`tax.classes.${row.operation_class}`) : formatPercent(row.rate_pct, locale.value);
}

const columns = computed<DataTableColumn<CategoryRowOut>[]>(() => [
  // Each text filter as long as CategoryListIn takes it.
  {
    key: 'display_name',
    label: t('tax.categories.columns.name'),
    sortable: true,
    filter: { type: 'text', maxlength: 255 },
  },
  { key: 'key', label: t('tax.categories.columns.key'), sortable: true, priority: 4, filter: { type: 'text', maxlength: 80 } },
  {
    key: 'display_description',
    label: t('tax.categories.columns.description'),
    sortable: true,
    priority: 5,
    format: (_, row) => row.display_description.trim() || '—',
    filter: { type: 'text', maxlength: 1000 },
  },
  {
    key: 'is_system',
    label: t('tax.categories.columns.origin'),
    sortable: true,
    priority: 3,
    cell: 'origin',
    filter: {
      type: 'select',
      options: [
        { value: 'true', label: t('tax.categories.origin.system') },
        { value: 'false', label: t('tax.categories.origin.custom') },
      ],
    },
  },
  {
    key: 'is_active',
    label: t('tax.categories.columns.active'),
    sortable: true,
    priority: 2,
    format: (value) => (value ? t('tax.yes') : t('tax.no')),
  },
  { key: 'rate_pct', label: t('tax.categories.columns.rate'), align: 'right', priority: 1, format: (_, row) => rateToday(row) },
]);

// ── A category of the business's own: edit, deactivate, restore ─────────────────────────────────────────────────────
/** The category the form window shows: `null` for a new one. */
const editing = ref<CategoryOut | null>(null);
const formOpen = ref(false);

function openForm(category: CategoryOut | null): void {
  editing.value = category;
  formOpen.value = true;
}

const deactivation = useCommand('tax.category.deactivate');
const { restoring, confirmOpen, askToDeactivate, deactivate, restore } = useActiveSwitch({
  deactivation,
  activation: useCommand('tax.category.activate'),
  refOf: (row: CategoryRowOut) => ({ tax_category_key: row.key }),
  idOf: (row: CategoryRowOut) => row.key,
});

const actions = computed<DataTableAction<CategoryRowOut>[]>(() =>
  canManage.value
    ? [
        { id: 'edit', label: t('tax.categories.actions.edit'), icon: 'create-outline', hidden: (row) => row.is_system },
        {
          id: 'deactivate',
          label: t('tax.categories.actions.deactivate'),
          icon: 'ban-outline',
          color: 'danger',
          hidden: (row) => row.is_system || !row.is_active,
        },
        {
          id: 'restore',
          label: t('tax.categories.actions.restore'),
          icon: 'arrow-undo-outline',
          color: 'success',
          hidden: (row) => row.is_system || row.is_active,
          loading: (row) => restoring.value === row.key,
        },
      ]
    : [],
);

function onAction({ actionId, row }: { actionId: string; row: CategoryRowOut }): void {
  // The server checks the permission on every command; the page does not offer what it would refuse.
  if (!canManage.value || row.is_system) return;
  if (actionId === 'edit') openForm(row);
  else if (actionId === 'deactivate' && row.is_active) askToDeactivate(row);
  else if (actionId === 'restore' && !row.is_active) void restore(row);
}
</script>

<template>
  <AppPage
    :title="$t('tax.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('tax.tabs.label')"
  >
    <PageNotices
      testid="tax-categories"
      :status="status"
      :error="error"
      :read-only="!canManage"
    />
    <SetupNotice v-if="canManage" />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:filters="filters"
      testid="tax-categories"
      :list-query="{ operation: 'tax.category.list', params: { ...listParams() } }"
      fill
      server-side
      searchable
      :filter-errors="filterErrors"
      row-key="key"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('tax.categories.entity.one'), many: $t('tax.categories.entity.many') }"
      :loading="status === 'loading'"
      :error="tableError"
      :addable="canManage"
      :actions="actions"
      :search-placeholder="$t('tax.categories.search')"
      :labels="{ add: $t('tax.add'), loadError: $t('tax.categories.loadError'), retry: $t('tax.live.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @add="openForm(null)"
      @action="onAction"
      @retry="refresh()"
    >
      <template #filters>
        <StatusSelect
          v-model="categoryStatus"
          testid="tax-categories-status"
        />
      </template>
      <template #origin="{ row }">
        <span
          v-if="row.is_system"
          class="tax-origin"
          data-testid="tax-category-system"
        >
          <HubIcon name="ion:lock-closed-outline" />
          {{ $t('tax.categories.origin.system') }}
        </span>
        <span
          v-else
          data-testid="tax-category-custom"
        >{{ $t('tax.categories.origin.custom') }}</span>
      </template>
      <template #empty>
        <EmptyState
          data-testid="tax-categories-empty"
          icon="pricetags-outline"
          :heading="table.filtered.value ? $t('tax.noResults') : $t('tax.categories.empty')"
          :message="table.filtered.value ? $t('tax.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <template v-if="canManage">
      <CategoryFormModal
        v-model:open="formOpen"
        :category="editing"
      />
      <ConfirmDialog
        v-model:open="confirmOpen"
        testid="tax-category-deactivate"
        tone="danger"
        :title="$t('tax.categories.deactivate.title')"
        :message="$t('tax.categories.deactivate.message')"
        :confirm-label="$t('tax.categories.deactivate.confirm')"
        :pending="deactivation.pending.value"
        :error="deactivation.error.value"
        @confirm="deactivate"
      />
    </template>
  </AppPage>
</template>

<style scoped>
.tax-origin {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}
</style>
