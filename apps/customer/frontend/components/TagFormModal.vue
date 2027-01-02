<script setup lang="ts">
// «New tag» and «Edit · {name}» (CUSTOMER-F28), the product's panel of the Tags table as the shared FormModal, with the
// fields each operation's model describes: Name and Color; editing adds «Active». Saved: «Tag created» / «Tag updated».
// A name taken by another active tag is said under «Name»; anything else on top of the form.
import { FormModal, OperationFields } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { computed } from 'vue';

import { withApproval } from '../../../../base/frontend/lib/approval';
import { useOperationFormDialog } from '../../../../base/frontend/lib/operation-form-dialog';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import type { TagIn, TagPatchIn, TagRow } from '../operations/tags';
import ColorSelect from './ColorSelect.vue';

const open = defineModel<boolean>('open', { default: false });

const props = defineProps<{ tag: TagRow | null }>();

const { t } = useCustomerI18n();
const create = useCommand('customer.tag.create');
const update = useCommand('customer.tag.update');
const pending = computed(() => create.pending.value || update.pending.value);
const error = computed(() => create.error.value ?? update.error.value);

const { form, values, canDismiss } = useOperationFormDialog({
  create: 'customer.tag.create',
  edit: 'customer.tag.update',
  open,
  inside: 'customer-tag-form',
  record: () => props.tag?.id,
  start: (rules) => {
    const tag = props.tag;
    return tag ? { name: tag.name, color: tag.color || 'primary', is_active: tag.is_active } : rules.blank();
  },
  onOpen: () => {
    create.error.value = null;
    update.error.value = null;
  },
});

const title = computed(() => (props.tag ? t('customer.tags.editTitle', { name: props.tag.name }) : t('customer.tags.new')));

async function save(): Promise<void> {
  const fields = form.rules.value.sent(values.value);
  try {
    // A manager's PIN lets an employee create or change it (BASE-F84, `apps.py` `approvals`).
    const editing = props.tag;
    if (editing) await withApproval(() => update.run({ ...(fields as Partial<TagPatchIn>), id: editing.id }));
    else await withApproval(() => create.run(fields as unknown as TagIn));
  } catch {
    return; // the form paints the refusal.
  }
  open.value = false;
  toastSuccess(t(props.tag ? 'customer.tags.updated' : 'customer.tags.created'));
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="customer-tag-form"
    :copy-link="!!tag"
    :phone-layout="tag ? 'fullscreen' : 'sheet'"
    :title="title"
    :pending="pending"
    :error="error"
    :missing="form.rules.value.missing(values)"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <OperationFields
        v-model="values"
        :form="form"
        testid="customer-tag-form"
        class="customer-config-form"
        :field-errors="fieldErrors"
      >
        <!-- The theme's colours by their names, with a colour stored before that is none of them. -->
        <template #field-color="{ field, error: refused }">
          <ColorSelect
            :model-value="String(values.color ?? field.default ?? '')"
            testid="customer-tag-form-color"
            :label="$t('customer.tags.color')"
            :stored="tag?.color ?? ''"
            :name="field.name"
            :error-text="refused"
            @update:model-value="values = { ...values, color: $event }"
          />
        </template>
      </OperationFields>
    </template>
  </FormModal>
</template>

<style scoped>
.customer-config-form {
  gap: 0.75rem;
}
</style>
