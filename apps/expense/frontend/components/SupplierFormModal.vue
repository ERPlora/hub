<script setup lang="ts">
import { FormModal } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonInput } from '@ionic/vue';
import { ref, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import type { Supplier } from '../operations/expense';

const props = defineProps<{
  supplier: Supplier | null;
  /** The supplier is open at its own address: «Copy link», and the whole screen on a phone. */
  copyLink?: boolean;
}>();
const open = defineModel<boolean>('open', { default: false });

const { t } = useBaseI18n();
const save = useCommand('expense.supplier.update');
const name = ref('');
const taxId = ref('');

watch(
  () => [open.value, props.supplier?.id] as const,
  ([isOpen]) => {
    const supplier = props.supplier;
    if (!isOpen || !supplier) return;
    name.value = supplier.name;
    taxId.value = supplier.tax_id;
    save.error.value = null;
  },
  { immediate: true },
);
// After the opening fill above, so the window's first values are what «not changed» means.
const mayClose = useUnsavedFormOnOpen('expense-supplier-form', () => [name.value, taxId.value], open);

async function submit(): Promise<void> {
  if (!props.supplier) return;
  try {
    await save.run({ id: props.supplier.id, name: name.value, tax_id: taxId.value });
    open.value = false;
    toastSuccess(t('expense.suppliers.saved'));
  } catch {
    // FormModal keeps the refusal beside its fields.
  }
}
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="expense-supplier-form"
    :copy-link="copyLink"
    :phone-layout="copyLink ? 'fullscreen' : 'sheet'"
    :can-dismiss="mayClose"
    :title="$t('expense.suppliers.edit')"
    :submit-label="$t('expense.suppliers.save')"
    :pending="save.pending.value"
    :error="save.error.value"
    @submit="submit"
  >
    <template #default="{ fieldErrors }">
      <ion-input
        data-testid="expense-supplier-name"
        data-autofocus
        name="name"
        mode="md"
        fill="outline"
        label-placement="stacked"
        :label="$t('expense.suppliers.name')"
        :value="name"
        :error-text="fieldErrors.name"
        :aria-invalid="fieldErrors.name ? 'true' : 'false'"
        :class="{ 'ion-invalid ion-touched': fieldErrors.name }"
        @ion-input="name = String($event.detail.value ?? '')"
      />
      <ion-input
        data-testid="expense-supplier-tax-id"
        name="tax_id"
        mode="md"
        fill="outline"
        label-placement="stacked"
        autocapitalize="characters"
        :spellcheck="false"
        :label="$t('expense.suppliers.taxId')"
        :value="taxId"
        :error-text="fieldErrors.tax_id"
        :aria-invalid="fieldErrors.tax_id ? 'true' : 'false'"
        :class="{ 'ion-invalid ion-touched': fieldErrors.tax_id }"
        @ion-input="taxId = String($event.detail.value ?? '')"
      />
    </template>
  </FormModal>
</template>
