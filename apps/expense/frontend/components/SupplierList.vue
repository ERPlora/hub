<script setup lang="ts">
import { DataTable, type DataTableColumn, EmptyState, FormModal, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { toastSuccess, useSession } from '@erplora/ui/shell';
import { IonInput } from '@ionic/vue';
import { computed, ref } from 'vue';

import { stepBackWhenEmptied } from '../../../../base/frontend/lib/emptied-page';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useServerPage } from '../../../../base/frontend/lib/server-page';
import type { Supplier, SupplierSort } from '../operations/expense';

const { t } = useBaseI18n();
const session = useSession();
const canManage = computed(() => session.can('expense.manage'));
const table = useServerPage<SupplierSort>({ sort: 'name' });
/** The search and the order, without the page: also the table's list query. */
const listParams = computed(() => ({
  ...(table.words.value ? { search: table.words.value } : {}),
  sort: table.sort.value,
  dir: table.dir.value,
}));
const { data, status, error, refresh } = useLive('expense.supplier.list', () => ({ ...listParams.value, ...table.window.value }));
stepBackWhenEmptied(data, table.pageSize, table.goToPage);
const save = useCommand('expense.supplier.update');
const open = ref(false);
const editing = ref<Supplier>();
const name = ref('');
const taxId = ref('');
const columns = computed<DataTableColumn<Supplier>[]>(() => [
  { key: 'name', label: t('expense.suppliers.name'), identity: { icon: () => 'ion:people-outline' }, sortable: true },
  { key: 'tax_id', label: t('expense.suppliers.taxId'), sortable: true },
  { key: 'expense_count', label: t('expense.suppliers.expenseCount'), align: 'right', sortable: true },
]);
const actions = computed(() => canManage.value ? [{ id: 'edit', label: t('expense.suppliers.edit'), icon: 'ion:create-outline' }] : []);
const modalError = computed(() => {
  const failure = save.error.value;
  if (!failure) return null;
  return failure.code === 'expense.supplier_exists' ? { ...failure, fields: { tax_id: failure.message } } : failure;
});

function edit(row: Supplier): void {
  if (!canManage.value) return;
  editing.value = row;
  name.value = row.name;
  taxId.value = row.tax_id;
  save.error.value = null;
  open.value = true;
}

async function submit(): Promise<void> {
  if (!editing.value) return;
  try {
    await save.run({ id: editing.value.id, name: name.value, tax_id: taxId.value });
    open.value = false;
    toastSuccess(t('expense.suppliers.saved'));
  } catch {
    // FormModal keeps the refusal beside its fields.
  }
}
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
      testid="expense-suppliers-table"
      server-side
      :list-query="{ operation: 'expense.supplier.list', params: listParams }"
      searchable
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :max-window="table.max"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :columns="columns"
      :actions="actions"
      :row-clickable="canManage"
      :loading="!data && status === 'loading'"
      :error="status === 'error' ? error?.message : undefined"
      :search-placeholder="$t('expense.suppliers.search')"
      :labels="{ loadError: $t('expense.suppliers.loadError'), retry: $t('expense.live.retry') }"
      @page-change="table.goToPage"
      @page-size-change="table.setPageSize"
      @load-more="table.loadMore"
      @sort-change="table.setSort"
      @row-click="edit"
      @action="edit($event.row)"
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
    <FormModal
      v-model:open="open"
      testid="expense-supplier-form"
      :title="$t('expense.suppliers.edit')"
      :submit-label="$t('expense.suppliers.save')"
      :pending="save.pending.value"
      :error="modalError"
      @submit="submit"
    >
      <template #default="{ fieldErrors }">
        <ion-input
          data-testid="expense-supplier-name"
          data-autofocus
          name="name"
          mode="md"
          fill="outline"
          label-placement="stacked"
          :label="$t('expense.suppliers.name')"
          :value="name"
          :error-text="fieldErrors.name"
          :aria-invalid="fieldErrors.name ? 'true' : 'false'"
          :class="{ 'ion-invalid ion-touched': fieldErrors.name }"
          @ion-input="name = String($event.detail.value ?? '')"
        />
        <ion-input
          data-testid="expense-supplier-tax-id"
          name="tax_id"
          mode="md"
          fill="outline"
          label-placement="stacked"
          autocapitalize="characters"
          :spellcheck="false"
          :label="$t('expense.suppliers.taxId')"
          :value="taxId"
          :error-text="fieldErrors.tax_id"
          :aria-invalid="fieldErrors.tax_id ? 'true' : 'false'"
          :class="{ 'ion-invalid ion-touched': fieldErrors.tax_id }"
          @ion-input="taxId = String($event.detail.value ?? '')"
        />
      </template>
    </FormModal>
  </section>
</template>
