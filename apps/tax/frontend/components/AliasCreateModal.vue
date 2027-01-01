<script setup lang="ts">
// TAX-F14 (teach a category alias by hand): the fields of a new alias as the server describes them (an outside text the
// inventory importer will meet, its Category and its Origin), the Category in a Combo searching the server among all
// the business's, in a dialog (the old table's create panel). The server keeps the alias lowercase with single spaces
// and refuses a repeated one under Alias; the dialog closes when it is saved.
import { Combo, type ComboOption, FormModal, OperationFields } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { ref } from 'vue';

import { useOperationFormDialog } from '../../../../base/frontend/lib/operation-form-dialog';

import { categoryCombo } from '../lib/pickers';
import type { AliasIn } from '../operations/aliases';

const open = defineModel<boolean>('open', { default: false });

const { run, error, pending } = useCommand('tax.alias.create');

/** The category picker searches the server: all the business's categories, not a first page. */
const category = ref<ComboOption | null>(null);
const searchCategories = categoryCombo(useLiveClient());

// A new one opens blank: emptied as it closed, Ionic would paint the empty fields while it leaves.
const {
  form: fields,
  values: form,
  canDismiss,
} = useOperationFormDialog({
  operation: 'tax.alias.create',
  open,
  inside: 'tax-alias-form',
  start: (rules) => rules.blank(),
  onOpen: () => {
    category.value = null;
    error.value = null;
  },
});

function chooseCategory(option: ComboOption | null): void {
  category.value = option;
  form.value = { ...form.value, tax_category_key: option?.id ?? '' };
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
