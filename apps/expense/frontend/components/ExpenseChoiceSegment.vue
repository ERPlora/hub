<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';

import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';

defineProps<{
  modelValue: string;
  label: string;
  testid: string;
  /** The field's name in the expense: what the server refuses it by. */
  name?: string;
  options: readonly { value: string; label: string }[];
  readonly: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
/** A segment has no name of its own: the group around it says the change. */
const changed = useGroupChange('choice');

function choose(value: string): void {
  emit('update:modelValue', value);
  changed();
}
</script>

<template>
  <FieldGroup
    ref="choice"
    :name="name"
  >
    <span class="expense-choice__label">{{ label }}</span>
    <ion-segment
      :data-testid="testid"
      :value="modelValue"
      :aria-label="label"
      @ion-change="choose(String($event.detail.value ?? ''))"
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
  </FieldGroup>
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
