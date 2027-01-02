<script setup lang="ts">
// The group's sheet (WORKBOOK «Hoja del grupo»; MODIFIER-F04): «Group — {name}» with its rule, the group followed live
// (`modifier.group.get`; gone, the sheet closes), and a single server-side table, «Options», each with its allergens
// under its name (MODIFIER-F11), its supplement, «By default», its kitchen name and its own tax category. What the group
// applies to is chosen in its form. Whoever may manage adds, edits and deletes options (the option form, a
// confirmation); an employee only reads. A group that asks for more options than it has, and cannot repeat them, says
// the till could not complete it. It says `closed` once Ionic dismissed it: unmounting a presented modal leaves its
// overlay on screen. The sheet is at its own address, which «Copy link» copies.
import {
  AllergenRow,
  ConfirmDialog,
  CopyLinkButton,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  EmptyState,
  InlineFeedback,
  StatusPill,
  useLiveList,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonButton, IonButtons, IonContent, IonHeader, IonModal, IonTitle, IonToolbar } from '@ionic/vue';
import { computed, nextTick, ref, watch } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { formatDelta, useBusinessMoney } from '../lib/format';
import type { GroupOut, OptionListIn, OptionOut } from '../../../../frontend/generated/operation-types/modifier';
import OptionFormModal from './OptionFormModal.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{
  /** The group as the list painted it: what the sheet shows until its own read arrives. */
  group: GroupOut;
}>();

const open = defineModel<boolean>('open', { default: false });
/** Ionic has dismissed it (its animation done): only now may the page unmount it. */
const emit = defineEmits<{ closed: [] }>();

function dismissed(): void {
  open.value = false;
  emit('closed');
}

const t = useT();
const locale = useLocale();
const session = useSession();
const canManage = computed(() => session.can('modifier.manage'));

const detail = useLive('modifier.group.get', () => ({ id: props.group.id }));
const group = computed<GroupOut>(() => detail.data.value ?? props.group);

const optionTable = useServerTable({ sort: 'sort_order' });
const options = useLiveList(
  'modifier.option.list',
  () => ({ group_id: props.group.id, sort: optionTable.query.value.sort as NonNullable<OptionListIn['sort']> }),
  () => optionTable.windows.value,
);
const optionTotal = computed(() => options.data.value?.total ?? 0);

const rule = computed(() => group.value.choice_rule);
const short = computed(() => !group.value.allow_repeat && optionTotal.value > 0 && optionTotal.value < group.value.min_choices);
/** The business's currency (its country's), a dash until it answers: never a euro by default. */
const money = useBusinessMoney();
const delta = (cents: number) => formatDelta(cents, locale.value, t('modifier.free'), money.value);

const optionColumns = computed<DataTableColumn<OptionOut>[]>(() => [
  { key: 'name', label: t('modifier.sheet.columns.option'), sortable: true, cell: 'option' },
  { key: 'price_delta', label: t('modifier.sheet.columns.supplement'), sortable: true, priority: 1, align: 'right', format: (_, row) => delta(row.price_delta) },
  { key: 'is_default', label: t('modifier.sheet.columns.default'), priority: 2, cell: 'byDefault' },
  { key: 'kitchen_name', label: t('modifier.sheet.columns.kitchen'), priority: 3 },
  { key: 'tax_category_name', label: t('modifier.sheet.columns.tax'), priority: 4, cell: 'tax' },
]);
const optionActions = computed<DataTableAction<OptionOut>[]>(() =>
  canManage.value
    ? [
        { id: 'edit', label: t('modifier.sheet.edit'), icon: 'create-outline' },
        { id: 'delete', label: t('modifier.sheet.delete'), icon: 'trash-outline', color: 'danger' },
      ]
    : [],
);

// Options: the form and the deletion.
const editing = ref<OptionOut | null>(null);
const optionFormOpen = ref(false);
function openOption(option: OptionOut | null): void {
  editing.value = option;
  optionFormOpen.value = true;
}
const removeOption = useCommand('modifier.option.delete');
const deleting = ref<OptionOut | null>(null);
const deleteOpen = ref(false);
function onOptionAction({ actionId, row }: { actionId: string; row: OptionOut }): void {
  if (actionId === 'edit') openOption(row);
  if (actionId === 'delete') askDelete(row);
}
function askDelete(option: OptionOut): void {
  removeOption.error.value = null;
  deleting.value = option;
  deleteOpen.value = true;
}
async function confirmDelete(): Promise<void> {
  if (!deleting.value) return;
  try {
    await removeOption.run({ id: deleting.value.id });
  } catch {
    return; // The dialog says why.
  }
  deleteOpen.value = false;
}

// The group was deleted elsewhere: its open dialog closes first, then the sheet. A dialog still presented
// when the page unmounts the sheet would stay on screen over it.
watch(
  () => detail.error.value?.code,
  async (code) => {
    if (code !== 'not_found') return;
    const dialogOpen = optionFormOpen.value || deleteOpen.value;
    optionFormOpen.value = false;
    deleteOpen.value = false;
    if (dialogOpen) await nextTick();
    open.value = false;
  },
);
</script>

<template>
  <ion-modal
    :is-open="open"
    data-testid="modifier-sheet"
    @did-dismiss="dismissed"
  >
    <ion-header>
      <ion-toolbar>
        <ion-title data-testid="modifier-sheet-title">
          <span>{{ t('modifier.sheet.title', { name: group.name }) }}</span>
        </ion-title>
        <ion-buttons slot="end">
          <CopyLinkButton data-testid="modifier-sheet-copy-link" />
          <ion-button
            data-testid="modifier-sheet-close"
            @click="open = false"
          >
            {{ t('modifier.close') }}
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <p
        class="modifier-sheet__rule"
        data-testid="modifier-sheet-rule"
      >
        {{ rule }}
      </p>
      <InlineFeedback
        v-if="short"
        tone="warning"
        data-testid="modifier-sheet-short"
      >
        {{ t('modifier.sheet.short', { min: group.min_choices, count: optionTotal }) }}
      </InlineFeedback>

      <DataTable
        testid="modifier-sheet-options"
        class="modifier-sheet__table"
        server-side
        :title="t('modifier.sheet.options')"
        :rows="options.data.value?.rows ?? []"
        :total="optionTotal"
        :page="optionTable.page.value"
        :page-size="optionTable.pageSize.value"
        :sort="optionTable.sort.value"
        :sort-dir="optionTable.dir.value"
        :entity-label="{ one: t('modifier.sheet.entity.option.one'), many: t('modifier.sheet.entity.option.many') }"
        :loading="options.pending.value"
        :error="readFailed(options.status.value, options.error.value, options.data.value !== undefined) ? options.error.value?.message || t('modifier.sheet.optionsError') : undefined"
        :addable="canManage"
        :actions="optionActions"
        :labels="{ add: t('modifier.sheet.addOption'), loadError: t('modifier.sheet.optionsError'), retry: t('modifier.live.retry') }"
        :columns="optionColumns"
        @page-change="optionTable.goToPage"
        @load-more="optionTable.loadMore"
        @page-size-change="optionTable.setPageSize"
        @sort-change="optionTable.setSort"
        @add="openOption(null)"
        @action="onOptionAction"
        @retry="options.refresh()"
      >
        <template #option="{ row }">
          <span class="modifier-sheet__option">
            <span :data-testid="`modifier-sheet-options-row-${row.id}-name`">{{ row.name }}</span>
            <AllergenRow
              :codes="row.allergens"
              :testid="`modifier-sheet-options-allergens-${row.id}`"
            />
          </span>
        </template>
        <template #byDefault="{ row }">
          <StatusPill
            v-if="row.is_default"
            size="sm"
            tone="success"
            :label="t('modifier.sheet.default')"
          />
        </template>
        <template #tax="{ row }">
          <span>{{ row.tax_category_name ?? '' }}</span>
        </template>
        <template #empty>
          <EmptyState
            data-testid="modifier-sheet-options-empty"
            icon="options-outline"
            :heading="t('modifier.sheet.noOptions')"
          />
        </template>
      </DataTable>
    </ion-content>
  </ion-modal>
  <OptionFormModal
    v-model:open="optionFormOpen"
    :group="group"
    :option="editing"
  />
  <ConfirmDialog
    v-model:open="deleteOpen"
    testid="modifier-sheet-option-delete"
    tone="danger"
    :title="t('modifier.options.delete.title')"
    :message="deleting ? t('modifier.options.delete.message', { name: deleting.name }) : ''"
    :confirm-label="t('modifier.options.delete.confirm')"
    :cancel-label="t('modifier.cancel')"
    :pending="removeOption.pending.value"
    :error="removeOption.error.value"
    @confirm="confirmDelete"
    @cancel="deleteOpen = false"
  />
</template>

<style scoped>
.modifier-sheet__rule {
  margin: 0 0 12px;
  color: var(--ion-color-medium-shade, #5f5f5f);
}
.modifier-sheet__table {
  margin-top: 18px;
}
.modifier-sheet__option {
  display: grid;
  gap: 2px;
}
</style>
