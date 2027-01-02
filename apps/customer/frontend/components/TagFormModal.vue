<script setup lang="ts">
// «New tag» and «Edit · {name}» (CUSTOMER-F28), the product's panel of the Tags table as the shared
// FormModal: Name and Color; editing adds «Active». Saved: «Tag created» / «Tag updated». A name taken
// by another active tag is said under «Name»; anything else on top of the form.
import { FormModal, missingOf } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonCheckbox, IonInput } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { withApproval } from '../../../../base/frontend/lib/approval';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import type { TagRow } from '../../../../frontend/generated/operation-types/customer';
import ColorSelect from './ColorSelect.vue';

const open = defineModel<boolean>('open', { default: false });

const props = defineProps<{ tag: TagRow | null }>();

const { t } = useCustomerI18n();
const create = useCommand('customer.tag.create');
const update = useCommand('customer.tag.update');
const pending = computed(() => create.pending.value || update.pending.value);
const error = computed(() => create.error.value ?? update.error.value);

const name = ref('');
const color = ref('primary');
const active = ref(true);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    create.error.value = null;
    update.error.value = null;
    name.value = props.tag?.name ?? '';
    color.value = props.tag?.color || 'primary';
    active.value = props.tag?.is_active ?? true;
  },
  { immediate: true },
);

const title = computed(() => (props.tag ? t('customer.tags.editTitle', { name: props.tag.name }) : t('customer.tags.new')));
const invalid = (reason: string | undefined) => ({ 'ion-invalid': !!reason, 'ion-touched': !!reason });

async function save(): Promise<void> {
  const fields = { name: name.value.trim(), color: color.value };
  try {
    // A manager's PIN lets an employee create or change it (BASE-F84, `apps.py` `approvals`).
    const editing = props.tag;
    if (editing) await withApproval(() => update.run({ id: editing.id, ...fields, is_active: active.value }));
    else await withApproval(() => create.run(fields));
  } catch {
    return; // the form paints the refusal.
  }
  open.value = false;
  toastSuccess(t(props.tag ? 'customer.tags.updated' : 'customer.tags.created'));
}

const canDismiss = useUnsavedFormOnOpen('customer-tag-form', () => ({ name: name.value, color: color.value, active: active.value }), open);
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
    :missing="missingOf({ name })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="customer-config-form">
        <ion-input
          v-model="name"
          data-testid="customer-tag-form-name"
          :label="$t('customer.tags.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="60"
          name="name"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
        />
        <ColorSelect
          v-model="color"
          testid="customer-tag-form-color"
          :label="$t('customer.tags.color')"
          :stored="tag?.color ?? ''"
          name="color"
          :error-text="fieldErrors.color"
        />
        <ion-checkbox
          v-if="tag"
          data-testid="customer-tag-form-active"
          label-placement="end"
          justify="start"
          :checked="active"
          @ion-change="active = $event.detail.checked"
        >
          {{ $t('customer.tags.active') }}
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
