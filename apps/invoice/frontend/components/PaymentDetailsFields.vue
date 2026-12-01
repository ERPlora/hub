<script setup lang="ts">
// «Payment method» and «IBAN» (INVOICE-F27, INVOICE-F03): the Issuer's «Payment details» and «New manual invoice» show
// the same two fields; the server checks the IBAN and its refusal goes under it.
import { IonInput } from '@ionic/vue';

withDefaults(
  defineProps<{
    method: string;
    iban: string;
    fieldErrors: Readonly<Record<string, string>>;
    /** Prefix of the `data-testid` hooks (`<testid>-payment-method`, `<testid>-payment-iban`). */
    testid: string;
    readonly?: boolean;
  }>(),
  { readonly: false },
);
const emit = defineEmits<{ 'update:method': [value: string]; 'update:iban': [value: string] }>();

/** The longest IBAN (34) in groups of four. */
const IBAN_TYPED_MAX = 42;
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
</script>

<template>
  <div class="invoice-payment-fields">
    <ion-input
      :data-testid="`${testid}-payment-method`"
      name="payment_method"
      :label="$t('invoice.payment.method')"
      label-placement="floating"
      fill="outline"
      mode="md"
      :maxlength="100"
      :readonly="readonly"
      :value="method"
      :error-text="fieldErrors.payment_method"
      :class="invalid(fieldErrors.payment_method)"
      @ion-input="emit('update:method', String($event.detail.value ?? ''))"
    />
    <ion-input
      :data-testid="`${testid}-payment-iban`"
      name="payment_iban"
      :label="$t('invoice.payment.iban')"
      label-placement="floating"
      fill="outline"
      mode="md"
      autocapitalize="characters"
      autocomplete="off"
      :spellcheck="false"
      :maxlength="IBAN_TYPED_MAX"
      :readonly="readonly"
      :value="iban"
      :error-text="fieldErrors.payment_iban"
      :class="invalid(fieldErrors.payment_iban)"
      @ion-input="emit('update:iban', String($event.detail.value ?? ''))"
    />
  </div>
</template>

<style scoped>
.invoice-payment-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 14px;
}
</style>
