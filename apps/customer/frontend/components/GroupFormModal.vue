<script setup lang="ts">
// «New group» and «Edit · {name}» (CUSTOMER-F27), the product's panel of the Groups table as the shared FormModal, with
// the fields each operation's model describes: Name (required), Description and Order; editing adds «Active» (a group
// not active is no longer offered on the cards, which keep it). It asks no colour, which no screen shows; a colour
// already saved stays. Saved: «Group created» / «Group updated» and it closes; the live table paints the change. A name
// taken by another active group is said under «Name»; anything else on top of the form.
import { FormModal, OperationFields } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { computed } from 'vue';

import { withApproval } from '../../../../base/frontend/lib/approval';
import { useOperationFormDialog } from '../../../../base/frontend/lib/operation-form-dialog';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import type { GroupIn, GroupPatchIn, GroupRow } from '../operations/groups';

const open = defineModel<boolean>('open', { default: false });

const props = defineProps<{ group: GroupRow | null }>();

const { t } = useCustomerI18n();
const create = useCommand('customer.group.create');
const update = useCommand('customer.group.update');
const pending = computed(() => create.pending.value || update.pending.value);
const error = computed(() => create.error.value ?? update.error.value);

const { form, values, canDismiss } = useOperationFormDialog({
  create: 'customer.group.create',
  edit: 'customer.group.update',
  open,
  inside: 'customer-group-form',
  record: () => props.group?.id,
  start: (rules) => {
    const group = props.group;
    if (!group) return rules.blank();
    return { name: group.name, description: group.description, sort_order: String(group.sort_order), is_active: group.is_active };
  },
  onOpen: () => {
    create.error.value = null;
    update.error.value = null;
  },
});

const title = computed(() => (props.group ? t('customer.groups.editTitle', { name: props.group.name }) : t('customer.groups.new')));

async function save(): Promise<void> {
  const fields = form.rules.value.sent(values.value);
  try {
    // A manager's PIN lets an employee create or change it (BASE-F84, `apps.py` `approvals`).
    const editing = props.group;
    if (editing) await withApproval(() => update.run({ ...(fields as Partial<GroupPatchIn>), id: editing.id }));
    else await withApproval(() => create.run(fields as unknown as GroupIn));
  } catch {
    return; // the form paints the refusal.
  }
  open.value = false;
  toastSuccess(t(props.group ? 'customer.groups.updated' : 'customer.groups.created'));
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="customer-group-form"
    :copy-link="!!group"
    :phone-layout="group ? 'fullscreen' : 'sheet'"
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
        testid="customer-group-form"
        class="customer-config-form"
        :field-errors="fieldErrors"
      />
    </template>
  </FormModal>
</template>

<style scoped>
.customer-config-form {
  gap: 0.75rem;
}
</style>
