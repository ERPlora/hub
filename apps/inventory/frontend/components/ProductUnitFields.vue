<script setup lang="ts">
// The product form's «Unit of measure» and, for a unit of weight, «Approximate weight per box (kg)» (WORKBOOK
// INVENTORY-F26): Sales orders counts such a product in boxes and estimates it with that weight until it is weighed.
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, watch } from 'vue';

import type { Unit } from '../composables/useUnits';
import QuantityInput from './QuantityInput.vue';

const props = defineProps<{
  units: readonly Unit[];
  fieldErrors: Record<string, string | undefined>;
  showError: boolean;
}>();
const unit = defineModel<Unit['code']>('unit', { required: true });
const boxWeight = defineModel<string>('boxWeight', { required: true });

/** Each unit by the name the API gives it, which already carries its code («Unit (ud)»). */
const options = computed(() =>
  props.units.length ? props.units.map((each) => ({ code: each.code, label: each.name })) : [{ code: unit.value, label: unit.value }],
);
const weighed = computed(() => props.units.find((each) => each.code === unit.value)?.category === 'mass');
// A product that stops being weighed keeps no weight per box (only a change of unit, not the units arriving, clears it).
watch(unit, () => {
  if (!weighed.value && boxWeight.value) boxWeight.value = '';
});
const invalid = computed(() => ({ 'ion-invalid': !!props.fieldErrors.unit, 'ion-touched': !!props.fieldErrors.unit }));
</script>

<template>
  <ion-select
    data-testid="inventory-product-unit"
    :model-value="unit"
    :label="$t('inventory.form.unit')"
    label-placement="floating"
    fill="outline"
    mode="md"
    interface="popover"
    name="unit"
    :error-text="fieldErrors.unit"
    :class="invalid"
    @update:model-value="unit = ($event || 'ud') as Unit['code']"
  >
    <ion-select-option
      v-for="option in options"
      :key="option.code"
      :value="option.code"
    >
      {{ option.label }}
    </ion-select-option>
  </ion-select>
  <QuantityInput
    v-if="weighed"
    v-model="boxWeight"
    testid="inventory-product-box-weight"
    :label="$t('inventory.form.boxWeight')"
    name="box_weight"
    :error-text="fieldErrors.box_weight"
    :show-error="showError"
    positive
  />
</template>
