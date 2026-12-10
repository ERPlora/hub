<script setup lang="ts">
// The box where a task's sheet writes a new subtask or comment, and the button that adds it. Enter adds from a one-line
// box; a comment can take several lines, so there Enter starts a new one. The sheet ignores a second add while the
// first is on its way: props arrive a render late, too late for a double tap.
import { IonButton, IonInput, IonSpinner, IonTextarea } from '@ionic/vue';
import { computed } from 'vue';

const props = defineProps<{
  /** The box's testid; the button's is `buttonTestid`. */
  testid: string;
  buttonTestid: string;
  /** The box's label and the button's text. */
  label: string;
  placeholder: string;
  maxlength: number;
  multiline?: boolean;
  /** The person may not add here, or the sheet is busy with another order. */
  disabled?: boolean;
  /** What this box sent is on its way. */
  pending?: boolean;
}>();
const text = defineModel<string>({ required: true });
const emit = defineEmits<{ add: [] }>();

const off = computed(() => props.disabled || props.pending || !text.value.trim());

function add(): void {
  if (!off.value) emit('add');
}
const typed = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
</script>

<template>
  <div class="compose-box">
    <ion-textarea
      v-if="multiline"
      :data-testid="testid"
      :value="text"
      :label="label"
      :placeholder="placeholder"
      label-placement="floating"
      fill="outline"
      mode="md"
      auto-grow
      :rows="1"
      :maxlength="maxlength"
      @ion-input="text = typed($event.detail.value)"
    />
    <ion-input
      v-else
      :data-testid="testid"
      :value="text"
      :label="label"
      :placeholder="placeholder"
      label-placement="floating"
      fill="outline"
      mode="md"
      :maxlength="maxlength"
      @ion-input="text = typed($event.detail.value)"
      @keyup.enter="add"
    />
    <ion-button
      :data-testid="buttonTestid"
      size="small"
      :disabled="off"
      @click="add"
    >
      <ion-spinner
        v-if="pending"
        slot="start"
        name="crescent"
        aria-hidden="true"
      />
      {{ label }}
    </ion-button>
  </div>
</template>

<style scoped>
.compose-box {
  display: flex;
  gap: 12px;
  align-items: flex-end;
  margin-top: 8px;
}
.compose-box ion-input,
.compose-box ion-textarea {
  flex: 1;
}
</style>
