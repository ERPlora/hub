<script setup lang="ts">
// The foot of a sheet on a phone: its total and its one button always at hand. It is the page's footer, so the shell's
// notices come up above it instead of covering its button.
import { IonButton, IonFooter } from '@ionic/vue';

import './quote-sheet.css';

withDefaults(
  defineProps<{
    total: string;
    label: string;
    disabled?: boolean;
    /** The total's hook: `<testid>-foot-total`. */
    testid: string;
    /** The button's hook. */
    button: string;
  }>(),
  { disabled: false },
);
const emit = defineEmits<{ press: [] }>();
</script>

<template>
  <ion-footer class="ion-no-border invoice-sheet-foot">
    <div class="invoice-sheet-foot__total">
      <span>{{ $t('invoice.sheet.totals.total') }}</span>
      <strong :data-testid="`${testid}-foot-total`">{{ total }}</strong>
    </div>
    <ion-button
      :disabled="disabled"
      :data-testid="button"
      @click="emit('press')"
    >
      {{ label }}
    </ion-button>
  </ion-footer>
</template>
