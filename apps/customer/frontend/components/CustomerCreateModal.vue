<script setup lang="ts">
// «Add» of the customer list (CUSTOMER-F01): the card's form in the shared FormModal, the closest
// to the product's side panel of the table (UI-REQUESTS.md asks for that panel). One call with the
// whole card; only the name is required. Saved: the dialog closes and the live list and figures
// paint the new card by themselves. Refused: it stays open with what was typed; a 422 goes under
// its field (F11: a phone that is not one of its country) until that field is corrected, anything else on top of the
// form.
import { FormModal, missingOf } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { ref, useTemplateRef, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { blankCustomer, createInput } from '../lib/customerForm';
import { useCustomerCreate } from '../lib/useCustomerCreate';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import type { CustomerDetailOut } from '../../../../frontend/generated/operation-types/customer';
import CustomerForm from './CustomerForm.vue';

const open = defineModel<boolean>('open', { default: false });

const emit = defineEmits<{ created: [customer: CustomerDetailOut] }>();

const { t } = useCustomerI18n();
const { create, start, pending, error } = useCustomerCreate();

const form = ref(blankCustomer());
const cardForm = useTemplateRef<InstanceType<typeof CustomerForm>>('cardForm');

// Every opening starts from a blank card and no refusal.
watch(open, (isOpen) => {
  if (!isOpen) return;
  form.value = blankCustomer();
  start();
});

async function save(): Promise<void> {
  // A date the browser could not read would go as "" (no date): told under its field, not sent.
  if (cardForm.value && !cardForm.value.readable()) return;
  let customer: CustomerDetailOut;
  try {
    customer = await create(createInput(form.value));
  } catch {
    return; // `error` holds it: the form paints it.
  }
  open.value = false;
  emit('created', customer);
  toastSuccess(t('customer.create.created', { name: customer.name }));
}

const canDismiss = useUnsavedFormOnOpen('customer-create', () => form.value, open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="customer-create"
    :title="$t('customer.create.title')"
    :pending="pending"
    :error="error"
    :missing="missingOf({ name: form.name })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <CustomerForm
        ref="cardForm"
        v-model="form"
        mode="create"
        :errors="fieldErrors"
      />
    </template>
  </FormModal>
</template>
