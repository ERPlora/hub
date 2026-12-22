<script setup lang="ts">
// One stretch of a day a business is open: when it opens, when it closes and the cross that takes it away.
import { TimeField } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';

withDefaults(
  defineProps<{
    /** `HH:MM`. */
    opens: string;
    /** `HH:MM`. */
    closes: string;
    opensLabel: string;
    closesLabel: string;
    removeLabel: string;
    opensTestid: string;
    closesTestid: string;
    removeTestid: string;
    /** It cannot be taken away. */
    keep?: boolean;
    disabled?: boolean;
  }>(),
  { keep: false, disabled: false },
);

const emit = defineEmits<{ opens: [time: string]; closes: [time: string]; remove: [] }>();
</script>

<template>
  <div class="open-hours">
    <div class="open-hours__row">
      <TimeField
        :testid="opensTestid"
        :label="opensLabel"
        :model-value="opens"
        required
        :disabled="disabled"
        @update:model-value="emit('opens', $event)"
      />
      <TimeField
        :testid="closesTestid"
        :label="closesLabel"
        :model-value="closes"
        required
        :disabled="disabled"
        @update:model-value="emit('closes', $event)"
      />
      <ion-button
        class="open-hours__remove"
        fill="clear"
        color="medium"
        :data-testid="removeTestid"
        :aria-label="removeLabel"
        :title="removeLabel"
        :disabled="disabled || keep"
        @click="emit('remove')"
      >
        <HubIcon
          slot="icon-only"
          name="ion:close-outline"
        />
      </ion-button>
    </div>
  </div>
</template>

<style scoped>
.open-hours {
  container-type: inline-size;
}
.open-hours__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 8px;
  align-items: start;
}
.open-hours__remove {
  min-width: 44px;
  min-height: 44px;
  margin-top: 6px;
}
/* A field needs 140px for «12:00 PM» beside its clock: with less, one goes under the other. */
@container (max-width: 339px) {
  .open-hours__row {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .open-hours__row > :nth-child(2) {
    grid-area: 2 / 1;
  }
}
</style>
