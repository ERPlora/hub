<script setup lang="ts">
// The main button of a till sheet. While the sheet still waits for a choice it stays pressable, so that the sheet can
// point at what is missing, but it looks and is heard unavailable; its label says what is missing.
import { vNativeAria } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';

defineProps<{ testid: string; waiting?: boolean; disabled?: boolean }>();
const emit = defineEmits<{ press: [] }>();
</script>

<template>
  <ion-button
    v-native-aria="{ 'aria-disabled': waiting ? 'true' : undefined }"
    expand="block"
    class="pos-sheet-confirm"
    :class="{ 'pos-sheet-confirm--waiting': waiting }"
    :disabled="disabled"
    :data-testid="testid"
    @click="emit('press')"
  >
    <slot />
  </ion-button>
</template>
