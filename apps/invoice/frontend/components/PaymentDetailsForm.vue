<script setup lang="ts">
// The form of the Issuer's «Payment details» (INVOICE-F27): saved with its own «Save», only in what changed and without
// undoing what someone else saved (`invoice.payment_details.update`); whoever may not set up the issuer only looks.
import { SettingsFormFooter, useSettingsForm } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';

import { useT } from '../composables/useT';
import type { IssuerOut } from '../operations/issuer';
import PaymentDetailsFields from './PaymentDetailsFields.vue';

const props = defineProps<{ issuer: IssuerOut; readonly: boolean }>();

const t = useT();
const settings = useSettingsForm(() => props.issuer, useCommand('invoice.payment_details.update'), {
  toForm: (issuer: IssuerOut) => ({ payment_method: issuer.payment_method, payment_iban: issuer.payment_iban }),
});
const { form, set, fieldErrors } = settings;
</script>

<template>
  <form
    v-if="form"
    class="invoice-payment-form"
    data-testid="invoice-payment-form"
    novalidate
    @submit.prevent="settings.save()"
  >
    <PaymentDetailsFields
      testid="invoice-payment"
      :method="form.payment_method"
      :iban="form.payment_iban"
      :field-errors="fieldErrors"
      :readonly="readonly"
      @update:method="set('payment_method', $event)"
      @update:iban="set('payment_iban', $event)"
    />
    <SettingsFormFooter
      :settings="settings"
      testid="invoice-payment"
      :save-label="t('invoice.issuer.save')"
      :saved-label="t('invoice.payment.saved')"
      :error-heading="t('invoice.payment.failed')"
      :readonly="readonly"
    />
  </form>
</template>

<style scoped>
.invoice-payment-form {
  display: grid;
  gap: 14px;
}
</style>
