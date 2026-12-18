<script setup lang="ts">
import { DataTable, type DataTableColumn, EmptyState, InlineFeedback, useRecordWindow } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { tablePaging, useServerTable } from '../../../../base/frontend/lib/server-table';
import type { Supplier, SupplierSort } from '../operations/expense';
import SupplierFormModal from './SupplierFormModal.vue';

const { t } = useBaseI18n();
const session = useSession();
const canManage = computed(() => session.can('expense.manage'));
const table = useServerTable<SupplierSort, 'split'>({ sort: 'name', sortForm: 'split' });
const paging = tablePaging(table);
const { data, status, error, refresh } = useLiveList('expense.supplier.list', () => table.query.value, () => table.windows.value);
table.followResult(data);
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
      v-model:record="record"
      testid="expense-suppliers-table"
      server-side
      :list-query="{ operation: 'expense.supplier.list', params: { ...table.query.value } }"
      searchable
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      v-bind="paging"
      :columns="columns"
      :actions="actions"
      :row-clickable="canManage"
      :loading="!data && status === 'loading'"
      :error="status === 'error' ? error?.message : undefined"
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
      copy-link
    />
  </section>
</template>
