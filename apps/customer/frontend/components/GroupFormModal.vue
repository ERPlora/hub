<script setup lang="ts">
// «New group» and «Edit · {name}» (CUSTOMER-F27), the product's panel of the Groups table as the
// shared FormModal: Name (required), Description, Color and Order; editing adds «Active» (a group
// not active is no longer offered on the cards, which keep it). Saved: «Group created» / «Group
// updated» and it closes; the live table paints the change. A name taken by another active group is
// said under «Name»; anything else on top of the form.
import { DecimalInput, FormModal, missingOf, serverWhole } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonCheckbox, IonInput } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { withApproval } from '../../../../base/frontend/lib/approval';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import type { GroupRow } from '../operations/groups';
import ColorSelect from './ColorSelect.vue';

const open = defineModel<boolean>('open', { default: false });

const props = defineProps<{ group: GroupRow | null }>();

const { t } = useCustomerI18n();
const create = useCommand('customer.group.create');
const update = useCommand('customer.group.update');
const pending = computed(() => create.pending.value || update.pending.value);
const error = computed(() => create.error.value ?? update.error.value);

const name = ref('');
const description = ref('');
const color = ref('primary');
const order = ref('0');
const active = ref(true);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    create.error.value = null;
    update.error.value = null;
    name.value = props.group?.name ?? '';
    description.value = props.group?.description ?? '';
    color.value = props.group?.color || 'primary';
    order.value = String(props.group?.sort_order ?? 0);
    active.value = props.group?.is_active ?? true;
  },
  { immediate: true },
);

const title = computed(() => (props.group ? t('customer.groups.editTitle', { name: props.group.name }) : t('customer.groups.new')));
const invalid = (reason: string | undefined) => ({ 'ion-invalid': !!reason, 'ion-touched': !!reason });

async function save(): Promise<void> {
  const fields = {
    name: name.value.trim(),
    description: description.value.trim(),
    color: color.value,
    sort_order: (serverWhole(order.value) ?? 0) as number,
  };
  try {
    // A manager's PIN lets an employee create or change it (BASE-F84, `apps.py` `approvals`).
    const editing = props.group;
    if (editing) await withApproval(() => update.run({ id: editing.id, ...fields, is_active: active.value }));
    else await withApproval(() => create.run(fields));
  } catch {
    return; // the form paints the refusal.
  }
  open.value = false;
  toastSuccess(t(props.group ? 'customer.groups.updated' : 'customer.groups.created'));
}

const canDismiss = useUnsavedFormOnOpen('customer-group-form', () => ({ name: name.value, description: description.value, color: color.value, order: order.value, active: active.value }), open);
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
    :missing="missingOf({ name })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="customer-config-form">
        <ion-input
          v-model="name"
          data-testid="customer-group-form-name"
          :label="$t('customer.groups.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="100"
          name="name"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
        />
        <ion-input
          v-model="description"
          data-testid="customer-group-form-description"
          :label="$t('customer.groups.description')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="1000"
          name="description"
          :error-text="fieldErrors.description"
          :class="invalid(fieldErrors.description)"
        />
        <ColorSelect
          v-model="color"
          testid="customer-group-form-color"
          :label="$t('customer.groups.color')"
          :stored="group?.color ?? ''"
          name="color"
          :error-text="fieldErrors.color"
        />
        <DecimalInput
          v-model="order"
          whole
          testid="customer-group-form-order"
          :label="$t('customer.groups.order')"
          name="sort_order"
          :error-text="fieldErrors.sort_order"
        />
        <ion-checkbox
          v-if="group"
          data-testid="customer-group-form-active"
          label-placement="end"
          justify="start"
          :checked="active"
          @ion-change="active = $event.detail.checked"
        >
          {{ $t('customer.groups.active') }}
        </ion-checkbox>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.customer-config-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
</style>
