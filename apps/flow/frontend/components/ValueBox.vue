<script setup lang="ts">
// One value composed of text the owner types and data they pick (WORKBOOK FLOW-F11; the old module's
// `erp-flows-value`). A picked datum is a pill with the words it was chosen by — the path that makes it
// work exists only in the value —; every piece of text is its own box, as wide as its words and over as many lines as
// they need, so a typo in the middle of a sentence is fixed without rebuilding the line and the whole sentence reads
// without entering it; there is no expression mode. «Insert data» asks the
// editor's one picker (`pick`) and adds what it answers at the end. A datum that takes a closed list (a task's
// priority, `options`) is chosen by the words of its values instead, or is one datum inserted in its place; a long
// one (the countries) is searched by name; a yes or a no is chosen as Yes or No and kept as one. A day, a time or both
// (`moment`) are chosen with the field every other form has for them.
import { Combo, type ComboOption, DateField, DateTimeField, TimeField, twoWaysText } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref } from 'vue';

import { withoutRow, withRow } from '../../../../base/frontend/lib/form-rows';
import { useNotBrought } from '../composables/useNotBrought';
import { usePhrasing } from '../composables/usePhrasing';
import type { ValueOption } from '../lib/choices';
import { partsToValue, type ValuePart, valueToParts } from '../lib/document';
import { figureText, isDecimalText, readValue, readWhole } from '../lib/figures';
import { fieldMoment, instantOf, type Moment } from '../lib/moments';
import { pathLabel } from '../lib/phrasing';
import type { CatalogOut } from '../operations/catalog';
import type { Step } from '../operations/document';
import InsertButton from './InsertButton.vue';
import NotBroughtNote from './NotBroughtNote.vue';

const props = defineProps<{
  modelValue: unknown;
  label: string;
  /** Prefix of the hooks: `<testid>-label`, `-text-<n>`, `-pill-<i>`, `-unpill-<i>`, `-insert`, `-error`, `-unbrought`. */
  testid: string;
  steps: readonly Step[];
  catalog: CatalogOut | null;
  /** Opens the picker; the chosen path, or `null` when it was closed. */
  pick: () => Promise<string | null>;
  helper?: string;
  errorText?: string;
  required?: boolean;
  /** The values of a closed list, or Yes and No, with their words: chosen, never typed. */
  options?: readonly ValueOption[];
  /** What it takes is a number: typed alone with a comma or a point, and shown in the language's decimal mark. */
  figure?: boolean;
  /** The number it takes is a whole one: «1.000» is a thousand. */
  whole?: boolean;
  /** What it takes is text: what is typed goes as it is written, a figure («600000123») or «true» too. */
  text?: boolean;
  /** What it takes is a day, a time or both. */
  moment?: Moment;
  /** What it takes are rows of data: only a datum of the automation is inserted, nothing is typed. */
  onlyData?: boolean;
  /** Its label is painted by what holds it, and here only names it. */
  bare?: boolean;
  /** What it takes is not known yet: nothing is typed, as a figure would be kept as text; a datum can be inserted. */
  waiting?: boolean;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>();
const phrasing = usePhrasing();
const notBrought = useNotBrought();
/** What its data read of the event that starts the automation and the last such event did not bring: marked. */
const unbrought = computed(() => notBrought(props.modelValue));

/** A closed list that is empty or holds one of its values is chosen; a datum inserted, or a value it does not
 *  have (to be corrected), is a value as any other. */
const choosing = computed(
  () => !!props.options?.length && (props.modelValue === '' || props.modelValue == null || props.options.some((option) => String(option.value) === String(props.modelValue))),
);

/** The value of the option chosen by its text in the list: a yes or a no stays one. */
const chosenValue = (text: string): unknown => props.options?.find((option) => String(option.value) === text)?.value ?? text;

/** Past this many values a closed list is searched by its names, in the order of the language, not scrolled. */
const LONG_LIST = 12;
const searching = computed(() => choosing.value && (props.options?.length ?? 0) > LONG_LIST);
const searchOptions = computed<ComboOption[]>(() =>
  (props.options ?? []).map((option) => ({ id: String(option.value), label: option.label })).sort((a, b) => a.label.localeCompare(b.label, phrasing.value.locale)),
);
const searched = computed(() => searchOptions.value.find((option) => option.id === String(props.modelValue)) ?? null);

const MOMENT_FIELDS = { date: DateField, time: TimeField, 'date-time': DateTimeField } as const;
/** The day or the time as its field holds it; `undefined` when the value is not chosen there: another kind of datum, one
 *  inserted, or one written another way, to be corrected as text. */
const picked = computed(() => props.moment && fieldMoment(props.moment, props.modelValue));

function setMoment(value: string | null): void {
  emit('update:modelValue', props.moment === 'date-time' ? instantOf(value ?? '') : (value ?? ''));
}

/** Chosen in a field that paints its own label and its error. */
const ownField = computed(() => searching.value || picked.value !== undefined);

/** Rows of data that came with the automation: said, never written out. */
const filled = computed(() => !!props.onlyData && typeof props.modelValue === 'object' && props.modelValue !== null);
/** Whether there is nothing to type in: rows of data, unless a text was written before they were told apart. */
const untyped = computed(() => !!props.onlyData && (filled.value || valueToParts(props.modelValue).every((part) => part.kind === 'field')));

/** The figure being typed and the value it was sent as: while the box holds it, it shows what is typed. */
const typed = ref<{ text: string; value: unknown } | null>(null);
/** The parts of the value, a figure alone in the language's decimal mark; one that reads two ways, as it was written. */
const shownParts = computed<ValuePart[]>(() => {
  const value = props.modelValue;
  const asWritten = typeof value !== 'number' && (!isDecimalText(value) || !!twoWaysText(value, phrasing.value.locale));
  if (!props.figure || asWritten) return valueToParts(value);
  return [{ kind: 'text', text: typed.value?.value === value ? typed.value.text : figureText(value, phrasing.value.locale) }];
});

/** Text, pill, text, pill, …, text: a box before, between and after every pill. */
const segments = computed<ValuePart[]>(() => {
  const out: ValuePart[] = [];
  for (const part of shownParts.value) {
    if (part.kind === 'field' && out.at(-1)?.kind !== 'text') out.push({ kind: 'text', text: '' });
    out.push(part);
  }
  if (out.at(-1)?.kind !== 'text') out.push({ kind: 'text', text: '' });
  return out;
});

/** The position of each text box among the text boxes (its hook). */
const textIndex = computed(() => {
  let n = 0;
  return segments.value.map((part) => (part.kind === 'text' ? n++ : -1));
});

/** The text of a value is one line: a line break, pasted or that came with the value, is a space. */
const oneLine = (text: string): string => text.replace(/\s*[\r\n]+\s*/g, ' ');

function send(next: ValuePart[]): void {
  const kept: ValuePart[] = [];
  for (const part of next) {
    if (part.kind === 'text' && kept.at(-1)?.kind === 'text') {
      kept[kept.length - 1] = { kind: 'text', text: (kept.at(-1) as { text: string }).text + part.text };
    } else kept.push(part);
  }
  const parts = kept.filter((part) => part.kind === 'field' || part.text !== '');
  const [only] = parts;
  const single = parts.length === 1 && only.kind === 'text' ? only.text : null;
  const alone = props.figure ? single : null;
  let value = alone === null ? partsToValue(parts) : (props.whole ? readWhole : readValue)(alone, phrasing.value.locale);
  if (props.text && single !== null) value = single;
  typed.value = alone === null ? null : { text: alone, value };
  emit('update:modelValue', value);
}

function type(index: number, text: string): void {
  send(segments.value.map((part, i) => (i === index ? { kind: 'text', text: oneLine(text) } : part)));
}

function unpill(index: number): void {
  send(withoutRow(segments.value, index));
}

async function insert(): Promise<void> {
  const path = await props.pick();
  if (path) send(choosing.value || picked.value !== undefined || filled.value ? [{ kind: 'field', path }] : withRow(segments.value, { kind: 'field', path }));
}
</script>

<template>
  <div
    class="flow-value"
    :data-testid="testid"
  >
    <span
      v-if="!ownField && !bare"
      class="flow-value__label"
      :data-testid="`${testid}-label`"
    >{{ label }}<span
      v-if="required"
      class="flow-value__required"
    > · {{ $t('flow.steps.required') }}</span></span>
    <Combo
      v-if="searching"
      :model-value="searched"
      :options="searchOptions"
      :label="label"
      :placeholder="$t('flow.steps.chooseValue')"
      :error-text="errorText"
      :testid="`${testid}-search`"
      @update:model-value="emit('update:modelValue', $event ? chosenValue(String($event.id)) : '')"
    />
    <component
      :is="MOMENT_FIELDS[moment]"
      v-else-if="moment && picked !== undefined"
      :model-value="picked"
      :label="label"
      :required="required"
      :error-text="errorText"
      :testid="`${testid}-${moment}`"
      @update:model-value="setMoment"
    />
    <div
      v-else
      class="flow-value__box"
      :class="{ 'flow-value__box--invalid': !!errorText }"
    >
      <IonSelect
        v-if="choosing"
        class="flow-value__choice"
        :data-testid="`${testid}-choice`"
        :value="modelValue == null ? '' : String(modelValue)"
        :aria-label="label"
        :placeholder="$t('flow.steps.chooseValue')"
        interface="popover"
        @ion-change="emit('update:modelValue', chosenValue(String($event.detail.value)))"
      >
        <IonSelectOption
          v-for="option in options"
          :key="String(option.value)"
          :value="String(option.value)"
        >
          {{ option.label }}
        </IonSelectOption>
      </IonSelect>
      <span
        v-if="untyped && segments.length === 1"
        class="flow-value__helper"
      >{{ $t(filled ? 'flow.steps.filledIn' : 'flow.steps.onlyData') }}</span>
      <template
        v-for="(part, index) in choosing ? [] : segments"
        :key="index"
      >
        <textarea
          v-if="part.kind === 'text' && !untyped"
          class="flow-value__text"
          rows="1"
          :aria-label="label"
          :data-testid="`${testid}-text-${textIndex[index]}`"
          :value="oneLine(part.text)"
          :readonly="waiting"
          @input="type(index, ($event.target as HTMLTextAreaElement).value)"
          @keydown.enter.prevent
        />
        <span
          v-else-if="part.kind === 'field'"
          class="flow-value__pill"
          :class="{ 'flow-value__pill--unbrought': unbrought.includes(part.path) }"
        >
          <span :data-testid="`${testid}-pill-${index}`">{{ pathLabel(part.path, { steps, catalog, p: phrasing }) }}</span>
          <button
            type="button"
            class="flow-value__unpill"
            :aria-label="$t('flow.steps.removeData')"
            :title="$t('flow.steps.removeData')"
            :data-testid="`${testid}-unpill-${index}`"
            @click="unpill(index)"
          >
            <HubIcon name="ion:close-outline" />
          </button>
        </span>
      </template>
    </div>
    <div class="flow-value__foot">
      <InsertButton
        :data-testid="`${testid}-insert`"
        @click="insert"
      />
      <span
        v-if="helper"
        class="flow-value__helper"
      >{{ helper }}</span>
    </div>
    <span
      v-if="errorText && !ownField"
      class="flow-value__error"
      :data-testid="`${testid}-error`"
    >{{ errorText }}</span>
    <NotBroughtNote
      :paths="unbrought"
      :steps="steps"
      :catalog="catalog"
      :data-testid="`${testid}-unbrought`"
    />
  </div>
</template>

<style scoped>
.flow-value {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}
.flow-value__label {
  font-size: 0.78rem;
  color: var(--ep-text-muted);
}
.flow-value__required {
  font-style: italic;
}
.flow-value__box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
  min-height: 2.6rem;
  padding: 0.3rem 0.45rem;
  border: 1px solid var(--ep-border, var(--ion-border-color, #d7d5cc));
  border-radius: 10px;
  background: var(--ion-card-background);
}
.flow-value__box:focus-within {
  border-color: var(--ion-color-primary);
}
.flow-value__box--invalid {
  border-color: var(--ion-color-danger);
}
.flow-value__choice {
  flex: 1 1 10rem;
  min-width: 6rem;
  min-height: 2rem;
}
/* As wide as its words, so the sentence runs on into the pill after it, and over the lines they need once they fill the
   box. The last one takes the room left over: a press on the empty end of the box writes there. */
.flow-value__text {
  flex: 0 1 auto;
  field-sizing: content;
  min-width: 6rem;
  max-width: 100%;
  overflow: hidden;
  overflow-wrap: anywhere;
  resize: none;
  border: 0;
  outline: none;
  background: transparent;
  font: inherit;
  color: inherit;
  padding: 0.25rem 0;
}
.flow-value__text:read-only {
  color: var(--ep-text-muted);
}
.flow-value__text:last-child {
  flex-grow: 1;
}
/* Without field-sizing (before Chrome 123, Safari 26.2 and Firefox 152) it keeps one line, the whole width of the box. */
@supports not (field-sizing: content) {
  .flow-value__text {
    flex-basis: 100%;
    overflow: auto;
  }
}
.flow-value__pill {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  max-width: 100%;
  padding: 0.15rem 0.2rem 0.15rem 0.6rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ion-color-primary) 14%, transparent);
  color: var(--ion-color-primary-shade, var(--ion-color-primary));
  font-size: 0.85rem;
  font-weight: 600;
}
.flow-value__pill--unbrought {
  background: var(--ep-warning-tint);
  color: var(--ep-warning-text);
}
.flow-value__unpill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  min-height: 2rem;
}
.flow-value__unpill {
  min-width: 2rem;
  justify-content: center;
  border-radius: 999px;
}
.flow-value__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.flow-value__helper {
  font-size: 0.78rem;
  color: var(--ep-text-muted);
}
.flow-value__error {
  font-size: 0.78rem;
  color: var(--ion-color-danger);
}
</style>
