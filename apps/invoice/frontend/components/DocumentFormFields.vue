<script setup lang="ts">
// The body of a document form, the same in «New manual invoice» (INVOICE-F03), «Convert into invoice» (INVOICE-F35) and
// the quote form (INVOICE-F28, F29): the notice of the business's money, what the form puts first (`head`), its two days
// side by side (`dates`), what it puts next (the default slot), «Notes», the lines and what it puts last (`after`). The
// notes and the lines are the form's, when it has them; what the server refused is said under its field.
import { IonInput } from '@ionic/vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import { invalidMarks } from '../lib/refusal';
import InvoiceLinesEditor from './InvoiceLinesEditor.vue';
import type { DraftLine } from './lines';

withDefaults(
  defineProps<{
    /** Prefix of the hooks: `<testid>-notes`. */
    testid: string;
    /** What the server refused, by the command's field. */
    fieldErrors?: Readonly<Record<string, string>>;
    /** The tax a typed rate is declared with (the business territory's), once known. */
    tax?: string;
    /** What a new line's rate starts with, as typed. */
    defaultRate?: string;
  }>(),
  { fieldErrors: () => ({}), tax: undefined, defaultRate: '' },
);

const notes = defineModel<string>('notes');
const lines = defineModel<DraftLine[]>('lines');

</script>

<template>
  <div class="document-form">
    <BusinessMoneyError />
    <slot name="head" />
    <div
      class="document-form__dates"
      data-testid="document-form-dates"
    >
      <slot name="dates" />
    </div>
    <slot />
    <ion-input
      v-if="notes !== undefined"
      :data-testid="`${testid}-notes`"
      name="notes"
      :label="$t('invoice.create.notes')"
      label-placement="floating"
      fill="outline"
      mode="md"
      :maxlength="2000"
      :value="notes"
      :error-text="fieldErrors.notes"
      :class="invalidMarks(fieldErrors.notes)"
      @ion-input="notes = String($event.detail.value ?? '')"
    />
    <InvoiceLinesEditor
      v-if="lines"
      v-model="lines"
      :field-errors="fieldErrors"
      :tax="tax"
      :default-rate="defaultRate"
    />
    <slot name="after" />
  </div>
</template>

<style scoped>
.document-form {
  display: grid;
  gap: 14px;
}
.document-form__dates {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: 14px;
}
</style>
