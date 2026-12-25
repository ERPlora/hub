<script setup lang="ts">
// A datum that takes several values (a task's tags, the services of an appointment), filled in one by one, each as a
// datum of its own (WORKBOOK FLOW-F11): written, chosen or inserted. It goes to the action as a list; a value still empty
// is not sent.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { withoutRow, withRow } from '../../../../base/frontend/lib/form-rows';
import { itemField, listOf, listValues } from '../lib/lists';
import type { CatalogOut, FieldOut, ItemOut } from '../operations/catalog';
import type { Step } from '../operations/document';
import ParamBox from './ParamBox.vue';
import RemoveButton from './RemoveButton.vue';

const props = defineProps<{
  modelValue: unknown;
  field: FieldOut & { item: ItemOut };
  operation: string;
  label: string;
  /** Prefix of the hooks: `<testid>-<n>` for each value, as `ValueBox`'s, `-remove-<n>`, `-add`, `-error`. */
  testid: string;
  steps: readonly Step[];
  catalog: CatalogOut | null;
  pick: () => Promise<string | null>;
  required?: boolean;
  helper?: string;
  errorText?: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: unknown[]] }>();

const item = computed(() => props.field.item);
const each = computed(() => itemField(props.field, item.value));

/** At least one box, to write the first value in. */
const boxes = (values: unknown[]): unknown[] => (values.length ? values : ['']);
const rows = ref<unknown[]>(boxes(listValues(props.modelValue, item.value)));
watch(
  () => props.modelValue,
  (value) => {
    if (JSON.stringify(value) !== JSON.stringify(listOf(rows.value, item.value))) rows.value = boxes(listValues(value, item.value));
  },
);

function send(next: unknown[]): void {
  rows.value = boxes(next);
  emit('update:modelValue', listOf(next, item.value));
}

const set = (index: number, value: unknown): void => send(rows.value.map((row, i) => (i === index ? value : row)));
</script>

<template>
  <div
    class="flow-list"
    role="group"
    :aria-label="label"
    :data-testid="testid"
  >
    <span class="flow-card__hint">{{ label }}<template v-if="required"> · {{ $t('flow.steps.required') }}</template></span>
    <div
      v-for="(value, index) in rows"
      :key="index"
      class="flow-list__row"
    >
      <ParamBox
        bare
        :testid="`${testid}-${index}`"
        :model-value="value"
        :field="each"
        :operation="operation"
        :label="label"
        :steps="steps"
        :catalog="catalog"
        :pick="pick"
        @update:model-value="set(index, $event)"
      />
      <RemoveButton
        v-if="rows.length > 1"
        :label="$t('flow.steps.removeValue')"
        :data-testid="`${testid}-remove-${index}`"
        @click="send(withoutRow(rows, index))"
      />
    </div>
    <IonButton
      v-if="rows.at(-1) !== ''"
      class="flow-list__add"
      fill="clear"
      size="small"
      :data-testid="`${testid}-add`"
      @click="rows = withRow(rows, '')"
    >
      <HubIcon
        slot="start"
        name="ion:add-outline"
      />{{ $t('flow.steps.addValue') }}
    </IonButton>
    <span
      v-if="helper"
      class="flow-card__hint"
    >{{ helper }}</span>
    <span
      v-if="errorText"
      class="flow-list__error"
      :data-testid="`${testid}-error`"
    >{{ errorText }}</span>
  </div>
</template>

<style scoped src="./spine.css"></style>
<style scoped>
.flow-list {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  min-width: 0;
}
.flow-list__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 0.25rem;
}
.flow-list__add {
  align-self: start;
}
.flow-list__error {
  font-size: 0.78rem;
  color: var(--ion-color-danger);
}
</style>
