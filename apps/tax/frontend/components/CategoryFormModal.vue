<script setup lang="ts">
// TAX-F02 (create a category of the business's own) and TAX-F20 (correct one): the fields of a new category as the
// server describes them, «Add» for a new one and «Save» for one that exists, whose Key is shown but never changes. The
// server validates; the dialog closes only when it saved, as it was (Ionic paints it while it leaves), and the live list
// paints the row by itself; a new one opens blank. A refusal stays in the dialog, under its field.
import { FormModal, OperationFields } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { useT } from '../composables/useT';
import type { CategoryOut } from '../operations/categories';
import { useOperationFormDialog } from '../../../../base/frontend/lib/operation-form-dialog';

const props = withDefaults(defineProps<{ category?: CategoryOut | null }>(), { category: null });
const open = defineModel<boolean>('open', { default: false });

const t = useT();
const creation = useCommand('tax.category.create');
const update = useCommand('tax.category.rename');
const editing = computed(() => props.category !== null);
const command = computed(() => (editing.value ? update : creation));
const pending = computed(() => command.value.pending.value);

const {
  form: fields,
  values: form,
  canDismiss,
} = useOperationFormDialog({
  operation: 'tax.category.create',
  open,
  inside: 'tax-category-form',
  record: () => props.category?.id,
  start: (rules) => {
    const opened = props.category;
    return opened ? { key: opened.key, name: opened.name, description: opened.description } : rules.blank();
  },
  onOpen: () => {
    creation.error.value = null;
    update.error.value = null;
  },
});

async function save(): Promise<void> {
  const { key, ...rest } = fields.rules.value.sent(form.value);
  try {
    if (editing.value) await update.run({ tax_category_key: String(key), ...rest });
    else await creation.run({ key: String(key), ...rest } as Parameters<typeof creation.run>[0]);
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
    testid="tax-category-form"
    :title="editing ? t('tax.categories.form.titleEdit') : t('tax.categories.form.title')"
    :submit-label="editing ? t('tax.save') : t('tax.add')"
    :pending="pending"
    :error="command.error.value"
    :missing="fields.rules.value.missing(form)"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <OperationFields
        v-model="form"
        :form="fields"
        testid="tax-category-form"
        :field-errors="fieldErrors"
        :disabled="editing ? ['key'] : []"
      />
    </template>
  </FormModal>
</template>
