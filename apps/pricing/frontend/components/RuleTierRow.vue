<script setup lang="ts">
// A tier of a «Tiered» rule (PRICING-F10): from which quantity it counts, its percent, and its ✕ while it is not the
// only one. On a narrow window the two fields go one under the other, so that each name is read whole.
import { DecimalInput } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput } from '@ionic/vue';
import { computed } from 'vue';

const props = defineProps<{
  index: number;
  min: string;
  percent: string;
  removable: boolean;
  /** The refusals of the form by field (`tiers.0.percent`). */
  errors: Readonly<Record<string, string | undefined>>;
  showError: boolean;
}>();
const emit = defineEmits<{ change: [value: { min?: string; percent?: string }]; remove: [] }>();

const name = computed(() => `tiers.${props.index}`);
const testid = computed(() => `pricing-rule-form-tier-${props.index}`);
const percentError = computed(() => props.errors[`${name.value}.percent`]);
</script>

<template>
  <div class="rule-tier-row">
    <div class="rule-tier-row__fields">
      <DecimalInput
        thousands
        :testid="`${testid}-min_quantity`"
        :name="`${name}.min_quantity`"
        :model-value="min"
        :label="$t('pricing.rules.form.tierFrom')"
        :error-text="errors[`${name}.min_quantity`]"
        :show-error="showError"
        @update:model-value="emit('change', { min: $event })"
      />
      <ion-input
        :data-testid="`${testid}-percent`"
        :name="`${name}.percent`"
        inputmode="decimal"
        :value="percent"
        :label="$t('pricing.rules.form.tierPercent')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :error-text="percentError"
        :class="{ 'ion-invalid': !!percentError, 'ion-touched': !!percentError }"
        @ion-input="emit('change', { percent: String($event.detail.value ?? '') })"
      />
    </div>
    <ion-button
      v-if="removable"
      class="rule-tier-row__remove"
      :data-testid="`${testid}-remove`"
      fill="clear"
      color="medium"
      :aria-label="$t('pricing.rules.form.removeTier')"
      :title="$t('pricing.rules.form.removeTier')"
      @click="emit('remove')"
    >
      <HubIcon
        slot="icon-only"
        name="ion:close-outline"
      />
    </ion-button>
  </div>
</template>

<style scoped>
.rule-tier-row {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
.rule-tier-row__fields {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
  gap: 10px;
  min-width: 0;
}
.rule-tier-row__remove {
  flex: none;
  min-width: var(--ep-touch-min);
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
