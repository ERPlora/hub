<script setup lang="ts">
import { DataTable, type DataTableColumn, type DataTableFilters, EmptyState, InlineFeedback, tablePaging, useLiveList, useRecordWindow, useServerTable } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, ref, watch } from 'vue';

import { useCustomFieldList } from '../../../../base/frontend/lib/custom-field-list';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { SupplierDetailOut, SupplierListIn, SupplierListRow } from '../../../../frontend/generated/operation-types/expense';
import SupplierFormModal from './SupplierFormModal.vue';
import { readFailure } from '../../../../base/frontend/lib/live-read';

type Supplier = Omit<SupplierListRow, 'field_values'> & Partial<Pick<SupplierListRow, 'field_values'> & Pick<SupplierDetailOut, 'custom_fields'>>;

const { t } = useBaseI18n();
const session = useSession();
const canManage = computed(() => session.can('expense.manage'));
/** The business's own fields: searched with the rest, the list's only filters, and written in the download. */
const own = useCustomFieldList<Supplier>('expense.supplier');
const filters = ref<DataTableFilters>({});
const table = useServerTable<NonNullable<SupplierListIn['sort']>, 'split'>({
  operation: 'expense.supplier.list',
  sort: 'name',
  sortForm: 'split',
  filters: () => own.params(filters.value),
});
watch(filters, (now) => table.restart({ narrowed: !!own.params(now).field_filters }));
const paging = tablePaging(table);
const { data, status, pending, error, refresh } = useLiveList('expense.supplier.list', () => table.query.value, () => table.windows.value);
const client = useLiveClient();
/** The supplier open in its window, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: editing, open, show } = useRecordWindow<Supplier>({
  rows: () => data.value?.rows ?? [],
  read: (id) => client.api.call('expense.supplier.get', { id }),
  readError: () => t('expense.suppliers.loadError'),
  allowed: () => canManage.value,
});
const columns = computed<DataTableColumn<Supplier>[]>(() => [
  { key: 'name', label: t('expense.suppliers.name'), identity: { icon: () => 'ion:people-outline' }, sortable: true },
  { key: 'tax_id', label: t('expense.suppliers.taxId'), sortable: true },
  { key: 'expense_count', label: t('expense.suppliers.expenseCount'), align: 'right', sortable: true },
  ...own.columns.value,
]);
const actions = computed(() => canManage.value ? [{ id: 'edit', label: t('expense.suppliers.edit'), icon: 'ion:create-outline' }] : []);
</script>

<template>
  <section data-testid="expense-suppliers">
    <InlineFeedback
      v-if="error?.code === 'app_inactive'"
      tone="warning"
      :heading="$t('expense.live.appInactive')"
    >
      {{ error.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="table.search.value"
      v-model:filters="filters"
      v-model:record="record"
      testid="expense-suppliers-table"
      server-side
      :table="table"
      searchable
      :filter-fields="own.filterFields.value"
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      v-bind="paging"
      :columns="columns"
      :actions="actions"
      :row-clickable="canManage"
      :loading="!data && pending"
      :error="readFailure(status, error, data !== undefined)?.message"
      :search-placeholder="$t('expense.suppliers.search')"
      :labels="{ loadError: $t('expense.suppliers.loadError'), retry: $t('expense.live.retry') }"
      route-query
      @row-click="show"
      @action="show($event.row)"
      @retry="refresh()"
    >
      <template #empty>
        <EmptyState
          icon="ion:people-outline"
          :heading="table.filtered.value ? $t('expense.list.noResultsHeading') : $t('expense.suppliers.empty')"
          :message="table.filtered.value ? $t('expense.suppliers.noResults') : undefined"
        />
      </template>
    </DataTable>
    <SupplierFormModal
      v-model:open="open"
      :supplier="editing"
      :custom-fields="own.of(editing)"
      copy-link
    />
  </section>
</template>
