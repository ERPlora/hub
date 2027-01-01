<script setup lang="ts">
// The pay of a staff member on the record's dialog (STAFF-F21): the hourly rate with the business's currency at its end,
// the commission and the private notes. The dialog owns the values and shows this only to whoever may see the pay.
import { DecimalInput } from '@erplora/ui/components';
import { IonInput, IonText, IonTextarea } from '@ionic/vue';

import type { MemberForm } from '../lib/memberForm';

defineProps<{
  form: MemberForm;
  /** The business's currency symbol; empty until it answers. */
  symbol: string;
  fieldErrors: Record<string, string>;
}>();
const emit = defineEmits<{ set: [field: 'hourly_rate' | 'commission_rate' | 'notes', value: string] }>();

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
</script>

<template>
  <section
    class="staff-pay"
    data-testid="staff-member-form-pay"
    :aria-label="$t('staff.members.form.compensation')"
  >
    <ion-input
      data-testid="staff-member-form-hourly_rate"
      name="hourly_rate"
      data-field
      inputmode="decimal"
      :value="form.hourly_rate"
      :label="$t('staff.members.form.hourlyRate')"
      label-placement="floating"
      fill="outline"
      mode="md"
      :error-text="fieldErrors.hourly_rate"
      :class="invalid(fieldErrors.hourly_rate)"
      @ion-input="emit('set', 'hourly_rate', text($event.detail.value))"
    >
      <ion-text
        v-if="symbol"
        slot="end"
        aria-hidden="true"
        data-testid="staff-member-form-hourly_rate-currency"
      >
        {{ symbol }}
      </ion-text>
    </ion-input>
    <DecimalInput
      testid="staff-member-form-commission_rate"
      name="commission_rate"
      data-field
      :model-value="form.commission_rate"
      :label="$t('staff.members.form.commission')"
      :error-text="fieldErrors.commission_rate"
      @update:model-value="emit('set', 'commission_rate', $event)"
    />
    <ion-textarea
      data-testid="staff-member-form-notes"
      name="notes"
      data-field
      class="staff-pay__wide"
      :value="form.notes"
      :label="$t('staff.members.form.notes')"
      label-placement="floating"
      fill="outline"
      mode="md"
      :auto-grow="true"
      :error-text="fieldErrors.notes"
      :class="invalid(fieldErrors.notes)"
      @ion-input="emit('set', 'notes', text($event.detail.value))"
    />
  </section>
</template>

<style scoped>
/* Two columns when the dialog is wide enough, one on a phone. */
.staff-pay {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 12px;
  align-items: center;
  border-top: 1px solid var(--ion-border-color, #e5e3dd);
  padding-top: 12px;
}

.staff-pay__wide {
  grid-column: 1 / -1;
}
</style>
