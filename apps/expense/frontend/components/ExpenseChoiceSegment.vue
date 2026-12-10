<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';

defineProps<{
  modelValue: string;
  label: string;
  testid: string;
  options: readonly { value: string; label: string }[];
  readonly: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<template>
  <div>
    <span class="expense-choice__label">{{ label }}</span>
    <ion-segment
      :data-testid="testid"
      :value="modelValue"
      :aria-label="label"
      @ion-change="emit('update:modelValue', String($event.detail.value ?? ''))"
    >
      <ion-segment-button
        v-for="option in options"
        :key="option.value"
        :value="option.value"
        :disabled="readonly"
      >
        <HubIcon
          v-if="modelValue === option.value"
          name="ion:checkmark-outline"
          data-testid="expense-choice-selected"
        />
        <ion-label>{{ option.label }}</ion-label>
      </ion-segment-button>
    </ion-segment>
  </div>
</template>

<style scoped>
.expense-choice__label {
  display: block;
  margin-bottom: 6px;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  font-weight: 650;
}
</style>
