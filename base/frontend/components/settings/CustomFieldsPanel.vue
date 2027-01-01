<script setup lang="ts">
// Settings › Custom fields (BASE-F145): the fields the business adds to its records. «Fields of» picks the records, out
// of those the apps that are on declare; below, the live table of their fields — Name, Type, Required, Order, Active —
// by their order on the record, with its search and filters. «Add», «Edit» (also a tap on the row) and «Delete», which
// deletes its values too.
import {
  ConfirmDialog,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useAddressValue } from '../../lib/address-choice';
import { withApproval } from '../../lib/approval';
import { useBaseI18n } from '../../lib/i18n';
import { listLink } from '../../lib/list-link';
import { readFailed } from '../../lib/live-read';
import type { CustomFieldListIn, CustomFieldRow } from '../../../../frontend/generated/operation-types/base';
import { CUSTOM_FIELD_TYPES } from '../../lib/custom-fields';
import ReconnectingNotice from '../ReconnectingNotice.vue';
import CustomFieldModal from './CustomFieldModal.vue';

const LIST = 'base.record_field.list';
const { t } = useBaseI18n();
const client = useLiveClient();

const { data: offered, status: asked, pending: offering, error: askError, refresh: askAgain } = useLive('base.record_field.entities', {});
const entities = computed(() => offered.value?.entities ?? []);
/** The records whose fields are shown, kept in the address: the first ones offered until the person picks others. */
const entity = useAddressValue('of', {
  valid: (said) => entities.value.some((one) => one.entity === said),
  fallback: () => entities.value[0]?.entity ?? '',
});

const list = useServerTable({ sort: 'sort_order', sortForm: 'split' });
/** A filter not in use is absent; yes or no as `'true'` or `'false'`. */
const filters = ref<DataTableFilters>({});
watch([filters, entity], () => list.restart({ narrowed: Object.keys(filters.value).length > 0 }));
const query = computed(() => {
  const { dir, ...page } = list.query.value;
  const { field_type, is_required, is_active } = filters.value;
  return {
    entity: entity.value,
    ...(field_type ? { field_type } : {}),
    ...(is_required ? { is_required: is_required === 'true' } : {}),
    ...(is_active ? { is_active: is_active === 'true' } : {}),
    ...page,
    descending: dir === 'desc',
  } as CustomFieldListIn;
});
const tableLink = listLink(LIST, () => query.value);
const { data: result, status, pending, error, refresh } = useLiveList(LIST, () => query.value, () => list.windows.value);
const tableError = computed(() =>
  readFailed(asked.value, askError.value, offered.value !== undefined) || readFailed(status.value, error.value, result.value !== undefined)
    ? (error.value?.message ?? t('base.customFields.loadError'))
    : undefined,
);

const yesNo = (value: boolean): string => t(value ? 'base.customFields.yes' : 'base.customFields.no');
const columns = computed<DataTableColumn<CustomFieldRow>[]>(() => [
  { key: 'name', label: t('base.customFields.name'), sortable: true },
  {
    key: 'field_type',
    label: t('base.customFields.type'),
    sortable: true,
    priority: 1,
    minWidth: '6rem',
    cell: 'type',
    filter: { type: 'select', options: CUSTOM_FIELD_TYPES.map((value) => ({ value, label: t(`base.customFields.types.${value}`) })) },
  },
  { key: 'is_required', label: t('base.customFields.required'), sortable: true, priority: 2, minWidth: '6.5rem', cell: 'required', filter: { type: 'boolean' } },
  { key: 'sort_order', label: t('base.customFields.order'), sortable: true, align: 'right', priority: 4, minWidth: '4.5rem' },
  { key: 'is_active', label: t('base.customFields.active'), sortable: true, cell: 'active', priority: 3, minWidth: '4.75rem', filter: { type: 'boolean' } },
]);

/** The field open in its window: the table keeps its id in the address, so a reload or a link opens it. */
const { record, shown: editing, open: formOpen, show: edit, create } = useRecordWindow<CustomFieldRow>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('base.record_field.detail', { id }) as Promise<unknown> as Promise<CustomFieldRow>,
  readError: () => t('base.customFields.loadError'),
  allowed: () => true,
});
const actions = computed<DataTableAction<CustomFieldRow>[]>(() => [
  { id: 'edit', label: t('base.customFields.edit'), icon: 'ion:create-outline' },
  { id: 'delete', label: t('base.customFields.delete'), icon: 'ion:trash-outline', color: 'danger' },
]);

const remove = useCommand('base.record_field.delete');
const asking = ref(false);
const deleting = ref<CustomFieldRow>();

function onAction({ actionId, row }: { actionId: string; row: CustomFieldRow }): void {
  if (actionId === 'edit') edit(row);
  if (actionId !== 'delete') return;
  remove.error.value = null;
  deleting.value = row;
  asking.value = true;
}

async function confirmDelete(): Promise<void> {
  const field = deleting.value;
  if (!field) return;
  try {
    await withApproval(() => remove.run({ id: field.id }));
  } catch {
    return; // The question shows the refusal.
  }
  asking.value = false;
  toastSuccess(t('base.customFields.deleted', { name: field.name }));
}
</script>

<template>
  <section class="custom-fields-panel">
    <ReconnectingNotice :status="status" />
    <EmptyState
      v-if="offered && !entities.length"
      data-testid="custom-fields-none"
      icon="layers-outline"
      :heading="t('base.customFields.noEntities')"
      :message="t('base.customFields.noEntitiesMessage')"
    />
    <template v-else>
      <ion-select
        v-if="entity"
        class="custom-fields-panel__entity"
        data-testid="custom-fields-entity"
        :model-value="entity"
        :label="t('base.customFields.entity')"
        label-placement="floating"
        interface="popover"
        fill="outline"
        mode="md"
        @update:model-value="entity = $event"
      >
        <ion-select-option
          v-for="one in entities"
          :key="one.entity"
          :value="one.entity"
        >
          {{ one.label }}
        </ion-select-option>
      </ion-select>
      <DataTable
        v-model:search="list.search.value"
        v-model:filters="filters"
        v-model:record="record"
        testid="custom-fields"
        :title="t('base.customFields.title')"
        server-side
        :table="tableLink"
        searchable
        row-clickable
        :rows="result?.rows ?? []"
        :total="result?.total ?? 0"
        :page="list.page.value"
        :page-size="list.pageSize.value"
        :sort="list.sort.value"
        :sort-dir="list.dir.value"
        :entity-label="{ one: t('base.customFields.one'), many: t('base.customFields.many') }"
        :loading="offering || pending"
        :error="tableError"
        :addable="!!entity"
        :actions="actions"
        :search-placeholder="t('base.customFields.search')"
        :labels="{ add: t('base.customFields.add'), loadError: t('base.customFields.loadError'), retry: t('base.customFields.retry') }"
        :columns="columns"
        route-query="fields"
        @page-change="list.goToPage"
        @load-more="list.loadMore"
        @page-size-change="list.setPageSize"
        @sort-change="list.setSort"
        @row-click="edit"
        @action="onAction"
        @add="create()"
        @retry="readFailed(asked, askError, offered !== undefined) ? askAgain() : refresh()"
      >
        <template #type="{ row }">
          <span data-testid="custom-fields-type">{{ t(`base.customFields.types.${(row as CustomFieldRow).field_type}`) }}</span>
        </template>
        <template #required="{ row }">
          <span data-testid="custom-fields-required">{{ yesNo((row as CustomFieldRow).is_required) }}</span>
        </template>
        <template #active="{ row }">
          <span data-testid="custom-fields-active">{{ yesNo((row as CustomFieldRow).is_active) }}</span>
        </template>
        <template #empty>
          <EmptyState
            data-testid="custom-fields-empty"
            icon="layers-outline"
            :heading="list.filtered.value ? t('base.customFields.noResults') : t('base.customFields.empty')"
            :message="list.filtered.value ? t('base.customFields.noResultsMessage') : undefined"
          />
        </template>
      </DataTable>
    </template>
    <CustomFieldModal
      v-model:open="formOpen"
      :field="editing"
      :entity="entity"
    />
    <ConfirmDialog
      v-model:open="asking"
      testid="custom-field-delete"
      tone="danger"
      :title="t('base.customFields.deleteTitle')"
      :message="t('base.customFields.deleteMessage', { name: deleting?.name ?? '' })"
      :confirm-label="t('base.customFields.delete')"
      confirm-icon="ion:trash-outline"
      :pending="remove.pending.value"
      :error="remove.error.value"
      @confirm="confirmDelete"
    />
  </section>
</template>

<style scoped>
.custom-fields-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.custom-fields-panel__entity {
  max-width: 24rem;
}
</style>
