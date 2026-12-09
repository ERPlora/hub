<script setup lang="ts">
// The colour of a group or a tag (CUSTOMER-F27, F28): the theme's colours by their names, and a colour stored before
// that is not one of them as one more option. The window's `name` lands on the select, where FormModal hears it.
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import { colorOptions } from '../lib/colors';

const props = defineProps<{
  testid: string;
  label: string;
  /** The colour the group or tag has saved (`''` for a new one). */
  stored: string;
  errorText?: string;
}>();
const color = defineModel<string>({ required: true });

const options = computed(() => colorOptions(props.stored));
const marked = computed(() => ({ 'ion-invalid': !!props.errorText, 'ion-touched': !!props.errorText }));
</script>

<template>
  <ion-select
    v-model="color"
    :data-testid="testid"
    :label="label"
    label-placement="floating"
    fill="outline"
    mode="md"
    interface="popover"
    :error-text="errorText"
    :class="marked"
  >
    <ion-select-option
      v-for="option in options"
      :key="option"
      :value="option"
    >
      {{ $te(`customer.colors.${option}`) ? $t(`customer.colors.${option}`) : option }}
    </ion-select-option>
  </ion-select>
</template>
