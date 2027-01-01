<script setup lang="ts">
// A datum an action or a read asks for (WORKBOOK FLOW-F11, FLOW-F37), in the box of what it takes: one of a closed list
// by its words, Yes or No, a number, a day or a time; a list, its values one by one; anything else, text with data inserted.
import { computed } from 'vue';

import { usePhrasing } from '../composables/usePhrasing';
import { fieldOptions } from '../lib/choices';
import { isList, onlyData } from '../lib/lists';
import { momentOf } from '../lib/moments';
import type { CatalogOut, FieldOut, ItemOut } from '../../../../frontend/generated/operation-types/flow';
import type { Step } from '../lib/document';
import ListBox from './ListBox.vue';
import ValueBox from './ValueBox.vue';

const props = defineProps<{
  modelValue: unknown;
  /** The datum, as the catalog has it; one the action no longer asks for is text. */
  field?: FieldOut;
  /** The action or read that asks for it. */
  operation: string;
  label: string;
  /** Prefix of the hooks, as `ValueBox`'s. */
  testid: string;
  steps: readonly Step[];
  catalog: CatalogOut | null;
  /** Opens the picker; the chosen path, or `null` when it was closed. */
  pick: () => Promise<string | null>;
  required?: boolean;
  errorText?: string;
  /** One of the values of a list, whose label is painted once above them. */
  bare?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>();
const phrasing = usePhrasing();

const takes = computed(() => {
  const field = props.field;
  if (!field) return {};
  const whole = field.type === 'integer';
  const figure = whole || field.type === 'number';
  return { options: fieldOptions(props.operation, field, phrasing.value), figure, whole, text: field.type === 'string', moment: momentOf(field.type), onlyData: onlyData(field) };
});
/** The datum when it is filled in with several values. */
const list = computed(() => (props.field && isList(props.field) ? (props.field as FieldOut & { item: ItemOut }) : undefined));
/** What either box is given, whatever the datum takes. */
const shared = computed(() => {
  const { modelValue, label, testid, steps, catalog, pick, required, errorText } = props;
  return { modelValue, label, testid, steps, catalog, pick, required, errorText };
});
</script>

<template>
  <ListBox
    v-if="list"
    v-bind="shared"
    :field="list"
    :operation="operation"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <ValueBox
    v-else
    v-bind="{ ...shared, ...takes }"
    :bare="bare"
    :waiting="!catalog"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
