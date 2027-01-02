<script setup lang="ts">
// The category form (WORKBOOK «Categorías», INVENTORY-F06), the old table's side panel as a dialog
// (FormModal; UI-REQUESTS.md asks for DataTable's side panel): «New category» or «Editing category —
// <name>», with the fields its operation's model describes: Name, Slug (empty: the server makes it from the name) and
// «Tax rate» («— (default)» or a tax category of Taxes, with its rate). An edit sends only what changed, so what the
// screen does not show (description, icon, colour, order) stays as it is, and an emptied slug keeps the category's own.
// A refusal stays in the dialog, each field's reason until that field is corrected. A new category whose answer is lost
// on its way says that it could not be confirmed, and «Save» again is the same attempt, which the server answers with
// the category it had created.
import { FormModal, type OperationFieldValue, OperationFields } from '@erplora/ui/components';
import { type InputOf, type OutputOf, useCommand } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useOperationFormDialog } from '../../../../base/frontend/lib/operation-form-dialog';

import { useT } from '../composables/useT';
import TaxCategorySelect from './TaxCategorySelect.vue';

type Category = OutputOf<'inventory.category.list'>['rows'][number];

const props = defineProps<{ category: Category | null }>();
const open = defineModel<boolean>('open', { default: false });

const { t } = useT();
const create = useAttemptedWrite('inventory.category.create', 'category', () => t('inventory.categories.form.unknown'));
const update = useCommand('inventory.category.update');

const opened = (category: Category) => ({ name: category.name, slug: category.slug, tax_category_key: category.tax_category_key ?? '' });

const { form, values, canDismiss } = useOperationFormDialog({
  create: 'inventory.category.create',
  edit: 'inventory.category.update',
  open,
  inside: 'inventory-category-form',
  record: () => props.category?.id,
  start: (rules) => (props.category ? opened(props.category) : rules.blank()),
  onOpen: () => {
    create.start();
    update.error.value = null;
  },
});

const editing = computed(() => props.category !== null);
const command = computed(() => (editing.value ? update : create));
const error = computed(() => command.value.error.value);
const pending = computed(() => command.value.pending.value);

const title = computed(() =>
  editing.value ? t('inventory.categories.form.editTitle', { name: props.category?.name ?? '' }) : t('inventory.categories.form.newTitle'),
);

const tax = computed(() => String(values.value.tax_category_key ?? ''));
function set(name: string, value: OperationFieldValue): void {
  values.value = { ...values.value, [name]: value };
}

/** What an edit of `category` sends: what changed; an emptied slug is not sent, and an emptied tax rate clears it. */
function changesOf(category: Category): Partial<InputOf<'inventory.category.update'>> {
  const was = opened(category);
  const now = { ...form.rules.value.sent(values.value), tax_category_key: tax.value } as typeof was;
  return Object.fromEntries(
    (Object.keys(was) as (keyof typeof was)[]).filter((name) => now[name] !== was[name] && !(name === 'slug' && !now.slug)).map((name) => [name, now[name]]),
  );
}

async function save(): Promise<void> {
  try {
    if (props.category) await update.run({ id: props.category.id, ...changesOf(props.category) });
    else await create.run(form.rules.value.sent(values.value) as unknown as InputOf<'inventory.category.create'>);
  } catch {
    return; // the dialog paints the error and stays open.
  }
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    :title="title"
    testid="inventory-category-form"
    :copy-link="editing"
    :phone-layout="editing ? 'fullscreen' : 'sheet'"
    :submit-label="editing ? $t('inventory.common.saveChanges') : $t('inventory.common.save')"
    :cancel-label="editing ? $t('inventory.categories.form.cancelEdit') : $t('inventory.common.cancel')"
    :pending="pending"
    :error="error"
    :missing="form.rules.value.missing(values)"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <OperationFields
        v-model="values"
        :form="form"
        testid="inventory-category"
        class="category-form"
        :field-errors="fieldErrors"
      >
        <template #field-tax_category_key="{ field, error: reason }">
          <TaxCategorySelect
            testid="inventory-category-tax"
            allow-default
            :label="field.label"
            :model-value="tax"
            :name="field.name"
            :error-text="reason"
            @update:model-value="set(field.name, $event)"
          />
        </template>
      </OperationFields>
    </template>
  </FormModal>
</template>

<style scoped>
.category-form {
  gap: 16px;
}
</style>
