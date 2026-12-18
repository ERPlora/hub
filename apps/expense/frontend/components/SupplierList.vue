<script setup lang="ts">
import { DataTable, type DataTableColumn, EmptyState, InlineFeedback, useRecordWindow } from '@erplora/ui/components';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import { stepBackWhenEmptied } from '../../../../base/frontend/lib/emptied-page';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { tablePaging, useServerPage } from '../../../../base/frontend/lib/server-page';
import type { Supplier, SupplierSort } from '../operations/expense';
import SupplierFormModal from './SupplierFormModal.vue';

const { t } = useBaseI18n();
const session = useSession();
const canManage = computed(() => session.can('expense.manage'));
const table = useServerPage<SupplierSort>({ sort: 'name' });
const paging = tablePaging(table);
/** The search and the order, without the page: also the table's list query. */
const listParams = computed(() => ({
  ...(table.words.value ? { search: table.words.value } : {}),
  sort: table.sort.value,
  dir: table.dir.value,
}));
const { data, status, error, refresh } = useLive('expense.supplier.list', () => ({ ...listParams.value, ...table.window.value }));
stepBackWhenEmptied(data, table.pageSize, table.goToPage);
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
      :list-query="{ operation: 'expense.supplier.list', params: listParams }"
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
