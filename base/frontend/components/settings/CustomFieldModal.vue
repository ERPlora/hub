<script setup lang="ts">
// «New custom field» and «Edit · {name}» (BASE-F145): Name, Type, the Options of a select (comma-separated), Order and
// Required; editing adds «Active» (an inactive field leaves the records and is not required; its values stay).
// The server's refusals go under their field until that field is corrected: a name taken, a select without options,
// a type that cannot change once records have values.
import { DecimalInput, FormModal, missingOf, serverWhole } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonCheckbox, IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../lib/unsaved-changes';
import { withApproval } from '../../lib/approval';
import { useBaseI18n } from '../../lib/i18n';
import type { CustomFieldRow } from '../../../../frontend/generated/operation-types/base';
import { CUSTOM_FIELD_TYPES } from '../../lib/custom-fields';

const open = defineModel<boolean>('open', { default: false });

const props = defineProps<{ field: CustomFieldRow | null; /** The records a new field is of. */ entity: string }>();

const { t } = useBaseI18n();
const create = useCommand('base.record_field.create');
const update = useCommand('base.record_field.update');
const pending = computed(() => create.pending.value || update.pending.value);
const error = computed(() => create.error.value ?? update.error.value);

const name = ref('');
const fieldType = ref<CustomFieldRow['field_type']>('text');
const options = ref('');
const order = ref('0');
const required = ref(false);
const active = ref(true);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    create.error.value = null;
    update.error.value = null;
    name.value = props.field?.name ?? '';
    fieldType.value = props.field?.field_type ?? 'text';
    options.value = (props.field?.options ?? []).join(', ');
    order.value = String(props.field?.sort_order ?? 0);
    required.value = props.field?.is_required ?? false;
    active.value = props.field?.is_active ?? true;
  },
  { immediate: true },
);

const title = computed(() => (props.field ? t('base.customFields.editTitle', { name: props.field.name }) : t('base.customFields.new')));
const invalid = (reason: string | undefined) => ({ 'ion-invalid': !!reason, 'ion-touched': !!reason });

async function save(): Promise<void> {
  const fields = {
    name: name.value.trim(),
    field_type: fieldType.value,
    options:
      fieldType.value === 'select'
        ? options.value
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : [],
    is_required: required.value,
    sort_order: (serverWhole(order.value) ?? 0) as number,
  };
  try {
    // A manager's PIN lets an employee create or change it (BASE-F84).
    const editing = props.field;
    if (editing) await withApproval(() => update.run({ id: editing.id, ...fields, is_active: active.value }));
    else await withApproval(() => create.run({ entity: props.entity, ...fields }));
  } catch {
    return; // the form paints the refusal.
  }
  open.value = false;
  toastSuccess(t(props.field ? 'base.customFields.updated' : 'base.customFields.created'));
}

const canDismiss = useUnsavedFormOnOpen('custom-field-form', () => ({ name: name.value, fieldType: fieldType.value, options: options.value, order: order.value, required: required.value, active: active.value }), open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="custom-field-form"
    :copy-link="!!field"
    :phone-layout="field ? 'fullscreen' : 'sheet'"
    :title="title"
    :pending="pending"
    :error="error"
    :missing="missingOf({ name })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="custom-field-form">
        <ion-input
          v-model="name"
          data-testid="custom-field-form-name"
          :label="t('base.customFields.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="100"
          name="name"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
        />
        <ion-select
          v-model="fieldType"
          data-testid="custom-field-form-type"
          :label="t('base.customFields.type')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          name="field_type"
          :error-text="fieldErrors.field_type"
          :class="invalid(fieldErrors.field_type)"
        >
          <ion-select-option
            v-for="type in CUSTOM_FIELD_TYPES"
            :key="type"
            :value="type"
          >
            {{ t(`base.customFields.types.${type}`) }}
          </ion-select-option>
        </ion-select>
        <ion-input
          v-if="fieldType === 'select'"
          v-model="options"
          data-testid="custom-field-form-options"
          :label="t('base.customFields.options')"
          label-placement="floating"
          fill="outline"
          mode="md"
          name="options"
          :error-text="fieldErrors.options"
          :class="invalid(fieldErrors.options)"
        />
        <DecimalInput
          v-model="order"
          whole
          testid="custom-field-form-order"
          :label="t('base.customFields.order')"
          name="sort_order"
          :error-text="fieldErrors.sort_order"
        />
        <ion-checkbox
          data-testid="custom-field-form-required"
          label-placement="end"
          justify="start"
          :checked="required"
          @ion-change="required = $event.detail.checked"
        >
          {{ t('base.customFields.required') }}
        </ion-checkbox>
        <ion-checkbox
          v-if="field"
          data-testid="custom-field-form-active"
          label-placement="end"
          justify="start"
          :checked="active"
          @ion-change="active = $event.detail.checked"
        >
          {{ t('base.customFields.active') }}
        </ion-checkbox>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.custom-field-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
</style>
