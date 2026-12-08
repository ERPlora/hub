<script setup lang="ts">
// Taxes → Aliases (TAX-F13, F14): the live `tax.alias.list` in a server-side DataTable — Alias,
// Category, Origin («Shipped» or «Learned») and Active —, search, column filters behind the table's
// funnel (Alias, Category, Origin) and sort by any column, 50 a page sorted by alias. «+» opens «New category alias» for whoever
// can manage; the new row arrives through the stream.
import { type DataTableColumn, type DataTableFilters, DataTable, EmptyState } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, reactive, ref, watch } from 'vue';

import AliasCreateModal from '../components/AliasCreateModal.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import SetupNotice from '../components/SetupNotice.vue';
import { useLiveList } from '../composables/useLiveList';
import { useServerTable } from '../composables/useServerTable';
import { useT } from '../composables/useT';
import { categorySearch, selectedCategory } from '../lib/pickers';
import type { AliasListIn, AliasOut, AliasSource } from '../operations/aliases';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

const tabs = useAppTabs('tax');

const SOURCES: readonly AliasSource[] = ['shipped', 'learned'];

const session = useSession();
const canManage = computed(() => session.can('tax.manage'));
const t = useT();
const client = useLiveClient();

const table = useServerTable({ sort: 'alias' });
/** The table's filters (its funnel): a filter not in use is absent. */
const filters = ref<DataTableFilters>({});
watch(filters, (now) => table.restart({ narrowed: Object.keys(now).length > 0 }));

const listParams = () => ({ ...filters.value, ...table.query.value }) as AliasListIn;
const { data: result, status, error, refresh } = useLiveList('tax.alias.list', listParams, () => table.windows.value);
table.followResult(result);

/** The Category filter searches the server: all the business's categories, not a first page. */
const categoryNames = reactive<Record<string, string>>({});
const findCategories = categorySearch(client, categoryNames);

const blocked = computed(() => blockingError(error.value));
/** A filter the server refused (a 422 of the list): said under the filter, the rows stay. */
const filterErrors = computed(() => error.value?.fields ?? {});
const tableError = computed(() => (status.value === 'error' && !Object.keys(filterErrors.value).length ? error.value?.message : undefined));
const creating = ref(false);

const columns = computed<DataTableColumn<AliasOut>[]>(() => [
  // As long as AliasListIn takes it.
  { key: 'alias', label: t('tax.aliases.columns.alias'), sortable: true, filter: { type: 'text', maxlength: 200 } },
  {
    key: 'tax_category_key',
    label: t('tax.aliases.columns.category'),
    sortable: true,
    priority: 1,
    filter: { type: 'lookup', load: findCategories, ...selectedCategory(filters.value.tax_category_key, categoryNames) },
  },
  {
    key: 'source',
    label: t('tax.aliases.columns.source'),
    sortable: true,
    priority: 3,
    format: (_, row) => t(`tax.aliases.source.${row.source}`),
    filter: { type: 'select', options: SOURCES.map((value) => ({ value, label: t(`tax.aliases.source.${value}`) })) },
  },
  {
    key: 'is_active',
    label: t('tax.aliases.columns.active'),
    sortable: true,
    priority: 2,
    format: (value) => (value ? t('tax.yes') : t('tax.no')),
  },
]);

</script>

<template>
  <AppPage
    :title="$t('tax.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('tax.tabs.label')"
  >
    <PageNotices
      testid="tax-aliases"
      :status="status"
      :error="error"
      :read-only="!canManage"
    />
    <SetupNotice v-if="canManage" />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:filters="filters"
      testid="tax-aliases"
      :list-query="{ operation: 'tax.alias.list', params: { ...listParams() } }"
      fill
      server-side
      searchable
      :filter-errors="filterErrors"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('tax.aliases.entity.one'), many: $t('tax.aliases.entity.many') }"
      :loading="status === 'loading'"
      :error="tableError"
      :addable="canManage"
      :search-placeholder="$t('tax.aliases.search')"
      :labels="{ add: $t('tax.add'), loadError: $t('tax.aliases.loadError'), retry: $t('tax.live.retry') }"
      :columns="columns"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @add="creating = true"
      @retry="refresh()"
    >
      <template #empty>
        <EmptyState
          data-testid="tax-aliases-empty"
          icon="swap-horizontal-outline"
          :heading="table.filtered.value ? $t('tax.noResults') : $t('tax.aliases.empty')"
          :message="table.filtered.value ? $t('tax.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <AliasCreateModal
      v-if="canManage"
      v-model:open="creating"
    />
  </AppPage>
</template>
