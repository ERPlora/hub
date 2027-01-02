<script setup lang="ts">
// «Add» of the customer list (CUSTOMER-F01): the card's form in the shared FormModal, the closest to the product's side
// panel of the table (UI-REQUESTS.md asks for that panel), with the fields and defaults of its operation's model. One
// call with the whole card; only the name is required. Saved: the dialog closes and the live list and figures paint the
// new card by themselves. Refused: it stays open with what was typed; a 422 goes under its field (F11: a phone that is
// not one of its country) until that field is corrected, anything else on top of the form.
import { FormModal } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { useTemplateRef } from 'vue';

import { useOperationFormDialog } from '../../../../base/frontend/lib/operation-form-dialog';

import { useCustomerCreate } from '../lib/useCustomerCreate';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import type { CustomerDetailOut, CustomerIn } from '../operations/cards';
import CustomerForm from './CustomerForm.vue';

const open = defineModel<boolean>('open', { default: false });

const emit = defineEmits<{ created: [customer: CustomerDetailOut] }>();

const { t } = useCustomerI18n();
const { create, start, pending, error } = useCustomerCreate();

// Every opening starts from a blank card and no refusal.
const { form, values, canDismiss } = useOperationFormDialog({
  create: 'customer.customer.create',
  open,
  inside: 'customer-create',
  start: (rules) => rules.blank(),
  onOpen: start,
});
const cardForm = useTemplateRef<InstanceType<typeof CustomerForm>>('cardForm');

async function save(): Promise<void> {
  // A number the browser could not read would go as typed: told under its field, not sent.
  if (cardForm.value && !cardForm.value.readable()) return;
  let customer: CustomerDetailOut;
  try {
    customer = await create(form.rules.value.sent(values.value) as unknown as CustomerIn);
  } catch {
    return; // `error` holds it: the form paints it.
  }
  open.value = false;
  emit('created', customer);
  toastSuccess(t('customer.create.created', { name: customer.name }));
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="customer-create"
    :title="$t('customer.create.title')"
    :pending="pending"
    :error="error"
    :missing="form.rules.value.missing(values)"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <CustomerForm
        ref="cardForm"
        v-model="values"
        :form="form"
        mode="create"
        :errors="fieldErrors"
      />
    </template>
  </FormModal>
</template>
