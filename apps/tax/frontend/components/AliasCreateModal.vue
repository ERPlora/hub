<script setup lang="ts">
// TAX-F14 (teach a category alias by hand): the fields of a new alias as the server describes them (an outside text the
// inventory importer will meet, its Category and its Origin), the Category in a Combo searching the server among all
// the business's, in a dialog (the old table's create panel). The server keeps the alias lowercase with single spaces
// and refuses a repeated one under Alias; the dialog closes when it is saved.
import { Combo, type ComboOption, FormModal, type OperationFieldValue, OperationFields, useOperationForm } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { categoryCombo } from '../lib/pickers';
import type { AliasIn } from '../operations/aliases';

const open = defineModel<boolean>('open', { default: false });

const fields = useOperationForm('tax.alias.create');
const form = ref<Record<string, OperationFieldValue | undefined>>({});
const { run, error, pending } = useCommand('tax.alias.create');

/** The category picker searches the server: all the business's categories, not a first page. */
const category = ref<ComboOption | null>(null);
const searchCategories = categoryCombo(useLiveClient());

function chooseCategory(option: ComboOption | null): void {
  category.value = option;
  form.value = { ...form.value, tax_category_key: option?.id ?? '' };
}

function reset(): void {
  form.value = fields.rules.value.blank();
  category.value = null;
  error.value = null;
}

async function save(): Promise<void> {
  try {
    const { alias, tax_category_key: key, ...rest } = fields.rules.value.sent(form.value);
    await run({ ...rest, alias: String(alias), tax_category_key: String(key) } as AliasIn);
  } catch {
    return; // `error` holds it and the dialog paints it.
  }
  open.value = false;
}

// A new one opens blank: emptied as it closed, Ionic would paint the empty fields while it leaves.
watch(open, (isOpen) => {
  if (isOpen) reset();
});
// Opened before its form arrived (it is read as the page mounts), it starts from that form once it comes.
watch(fields.model, (model, before) => {
  if (open.value && model && !before) reset();
});

const canDismiss = useUnsavedFormOnOpen('tax-alias-form', form, () => open.value && !!fields.model.value);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="tax-alias-form"
    :title="$t('tax.aliases.form.title')"
    :submit-label="$t('tax.add')"
    :pending="pending"
    :error="error"
    :missing="fields.rules.value.missing(form)"
    :submit-disabled="!fields.model.value"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <OperationFields
        v-model="form"
        :form="fields"
        testid="tax-alias-form"
        :field-errors="fieldErrors"
      >
        <template #field-tax_category_key="{ field, error: refused }">
          <Combo
            testid="tax-alias-form-category"
            :name="field.name"
            :model-value="category"
            :search="searchCategories"
            :label="field.label"
            :placeholder="$t('tax.aliases.form.categoryPlaceholder')"
            :error-text="refused"
            @update:model-value="chooseCategory"
          />
        </template>
      </OperationFields>
    </template>
  </FormModal>
</template>
