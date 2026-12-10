<script setup lang="ts">
// «Number format» of a series and of the quotes' numbering: the usual formats, each said as the first number it gives
// with the prefix and the year, and «Other format», a field written with placeholders. Either way the format text is
// what is saved. A format typed by hand stays under «Other format» even when it happens to be one of the list.
import { IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useT } from '../composables/useT';
import { DEFAULT_NUMBER_FORMAT, firstNumber, listedFormat, NUMBER_FORMATS } from '../lib/numberFormats';
import { invalidMarks } from '../lib/refusal';

const OTHER = 'other';

const props = defineProps<{
  /** The prefix the numbers carry; while there is none, the list says where it goes. */
  prefix: string;
  year: number;
  testid: string;
  /** The key of the window's refusal this field paints: the window tells the corrected field by it. */
  name: string;
  disabled?: boolean;
  errorText?: string;
}>();

const format = defineModel<string>({ required: true });

const t = useT();
const byHand = shallowRef(listedFormat(format.value) === null);
/** The last format this field wrote: any other comes from outside (the saved one arriving) and is chosen again. */
let written: string | null = null;

watch(format, (now) => {
  if (now !== written) byHand.value = listedFormat(now) === null;
});

const chosen = computed(() => (byHand.value ? OTHER : listedFormat(format.value)));
const options = computed(() => {
  const prefix = props.prefix.trim() || t('invoice.series.form.prefixSample');
  const listed = NUMBER_FORMATS.map((value) => {
    const number = firstNumber(value, { prefix, year: props.year });
    return { value, label: value ? number : t('invoice.series.form.formatDefault', { number }) };
  });
  return [...listed, { value: OTHER, label: t('invoice.series.form.formatOther') }];
});
const listError = computed(() => (byHand.value ? undefined : props.errorText));

function write(value: string): void {
  written = value;
  format.value = value;
}

function choose(value: string): void {
  byHand.value = value === OTHER;
  write(byHand.value ? format.value || DEFAULT_NUMBER_FORMAT : value);
}
</script>

<template>
  <ion-select
    :data-testid="testid"
    :name="name"
    :label="$t('invoice.series.form.format')"
    label-placement="floating"
    fill="outline"
    mode="md"
    interface="popover"
    :disabled="disabled"
    :value="chosen"
    :error-text="listError"
    :class="invalidMarks(listError)"
    @ion-change="choose(String($event.detail.value ?? ''))"
  >
    <!-- Keyed by its text too: ion-select repaints the chosen text only when an option is added, not when one is reworded. -->
    <ion-select-option
      v-for="option in options"
      :key="`${option.value}|${option.label}`"
      :value="option.value"
    >
      {{ option.label }}
    </ion-select-option>
  </ion-select>
  <ion-input
    v-if="byHand"
    :data-testid="`${testid}-other`"
    :name="name"
    :label="$t('invoice.series.form.formatOther')"
    :helper-text="$t('invoice.series.form.formatHint')"
    label-placement="floating"
    fill="outline"
    mode="md"
    :maxlength="60"
    :disabled="disabled"
    :value="format"
    :error-text="errorText"
    :class="invalidMarks(errorText)"
    @ion-input="write(String($event.detail.value ?? ''))"
  />
</template>
