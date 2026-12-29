<script setup lang="ts">
// The comparisons of «Only continue if…» and of the trigger's «Only when…» (WORKBOOK FLOW-F10, F11): one
// row per comparison — Data, Is, Value — and every one must hold. The data are chosen from what the
// automation has (`choices`), never typed; «present» asks yes or no; «one of» takes values separated
// by commas (or semicolons, «2,5; 3»); a number, with a comma or a point, or a yes/no typed is sent as one. A row without its data is refused on
// saving, and says so there. The value may also be another datum («the total is what the event brought»), picked with the
// editor's picker and shown as a pill in words. What a step leaves as yes or no (the catalog says which; FLOW-F25,
// F28) and a datum of the event that is a yes or a no (its value, or a real event's example, says so) are compared with
// Yes / No chosen, one or both for «one of»; one typed before («Sí») opens as chosen. A datum of the event whose app lists
// its values (a WhatsApp message's direction) is compared with one of them, or several for «one of», chosen by its words;
// a value saved that is not among them («Tarjeta» typed, where a sale keeps «Card») stays as one option more, marked.
import { twoWaysText } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { withoutRow, withRow } from '../../../../base/frontend/lib/form-rows';
import { useNotBrought } from '../composables/useNotBrought';
import { usePhrasing } from '../composables/usePhrasing';
import { useTriggerEvent } from '../composables/useTriggerEvent';
import { yesNoOptions } from '../lib/choices';
import { type ConditionRow, conditionRows, type DataChoice, OPERATORS, rowsToCondition } from '../lib/document';
import { figureText, isDecimalText, joined, readValue, separated } from '../lib/figures';
import { isPath } from '../lib/paths';
import { datumChoices, listedValues, pathLabel } from '../lib/phrasing';
import { asYesNo, chosenAsYesNo, chosenYesNo, leavesYesNo, withoutYesNo } from '../lib/yesNo';
import type { CatalogOut, EventChoiceOut } from '../operations/catalog';
import type { Condition, Operator, Step } from '../operations/document';
import InsertButton from './InsertButton.vue';
import NoDataNote from './NoDataNote.vue';
import NotBroughtNote from './NotBroughtNote.vue';

const props = defineProps<{
  modelValue: Condition | undefined;
  choices: readonly DataChoice[];
  steps: readonly Step[];
  catalog: CatalogOut | null;
  /** Why the last save refused the condition: said at the rows without their datum, or under them all when every row has
   *  one or there is none to choose (a disabled field fades its text). */
  error?: string;
  /** Prefix of the hooks: `<testid>-row-<n>`, `-path-<n>`, `-op-<n>`, `-value-<n>`, `-pill-<n>`, `-unpill-<n>`,
   *  `-insert-<n>`, `-remove-<n>`, `-locked-<n>`, `-unbrought-<n>`, `-add`, `-reason`, and those of `NoDataNote`. */
  testid: string;
  /** The data an app puts a condition on (FLOW-F36): their rows keep their datum and never come off; the value changes. */
  lockedBy?: { app: string; paths: readonly string[] } | null;
  /** Opens the editor's picker; the chosen path, or `null`. Without it a datum cannot be picked as the value. */
  pick?: () => Promise<string | null>;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: Condition] }>();
const phrasing = usePhrasing();
const event = useTriggerEvent();
const notBrought = useNotBrought();
/** The list of «Data» and the one of «Value»: a long name («1. Read an appointment › Start date, as text», «Debit
 *  card (not in the list)») wraps instead of being cut. */
const WRAPPED_LIST = { cssClass: 'flow-conditions__wrapped-list' };

/** A row and, while its value is being typed, the text as typed: «2,0» on the way to «2,05» is not rewritten «2». */
type Row = ConditionRow & { typed?: string };

const rows = ref<Row[]>(conditionRows(props.modelValue));
watch(
  () => props.modelValue,
  (now) => {
    if (JSON.stringify(now ?? {}) !== JSON.stringify(rowsToCondition(rows.value))) rows.value = conditionRows(now);
  },
);

/** The data offered: the choices, and the one a row already reads if it is not among them. */
const paths = computed(() => {
  const offered = props.choices.map((choice) => choice.path);
  for (const row of rows.value) if (row.path && !offered.includes(row.path)) offered.push(row.path);
  return offered;
});

const yesNo = computed(() => yesNoOptions(phrasing.value));

/** Whether `path` is a yes or a no: one a step leaves, or one a real event brought as such. */
const isYesNo = (path: string): boolean => leavesYesNo(path, props) || typeof props.choices.find((choice) => choice.path === path)?.example === 'boolean';

/** Whether the row's value is a Yes / No to choose: «present», or compared with a yes-or-no datum or with a yes or a no. */
function asksYesNo(row: ConditionRow): boolean {
  return row.op === 'exists' || (chosenAsYesNo(row) && (isYesNo(row.path) || [row.value].flat().some((one) => typeof one === 'boolean')));
}

/** The Yes or No chosen in row `index`, or those of «one of». */
function choose(index: number, chosen: string | string[]): void {
  patch(index, { value: Array.isArray(chosen) ? chosen.map((one) => one === 'true') : chosen === 'true' });
}

/** The values row `row` is chosen from when its datum takes those of a list, with the one it already has if it is not among them. */
const listed = (row: ConditionRow): readonly EventChoiceOut[] | undefined =>
  listedValues(row, { steps: props.steps, catalog: props.catalog, event: event.value, p: phrasing.value });

/** What of `value` stays when a row moves from the datum `from` to `to`: a value chosen from the list of `from` goes
 *  unless `to` lists it too; what was typed stays. */
function keptOnMove(from: string, to: string, value: unknown): unknown {
  const words = { steps: props.steps, catalog: props.catalog, event: event.value };
  const old = datumChoices(from, words)?.map((choice) => choice.value) ?? [];
  const next = datumChoices(to, words)?.map((choice) => choice.value) ?? [];
  const stays = (one: unknown): boolean => !old.includes(one as string) || next.includes(one as string);
  if (Array.isArray(value)) return value.filter(stays);
  return stays(value) ? value : '';
}

/** A new datum for row `index`: one of yes or no starts at Yes; another datum drops a Yes / No and a value chosen from
 *  the list of the datum it had. */
function setPath(index: number, path: string): void {
  const row = rows.value[index];
  let value = keptOnMove(row.path, path, row.value);
  if (chosenAsYesNo(row) && isYesNo(path)) value = asYesNo(row.op, value, props.catalog);
  else if (row.op !== 'exists' && !isYesNo(path)) value = withoutYesNo(value);
  patch(index, { path, value });
}

function send(next: Row[]): void {
  rows.value = next;
  emit('update:modelValue', rowsToCondition(next));
}

function patch(index: number, change: Partial<Row>): void {
  send(rows.value.map((row, i) => (i === index ? { ...row, typed: undefined, ...change } : row)));
}

function setOp(index: number, op: Operator): void {
  const row = rows.value[index];
  let value = row.value;
  if (op === 'exists') value = true;
  else if (row.op === 'exists') value = '';
  else if (op === 'in' && !Array.isArray(value)) value = value === '' ? [] : [value];
  else if (op !== 'in' && Array.isArray(value)) value = value[0] ?? '';
  if (isYesNo(row.path) && chosenAsYesNo({ ...row, op, value })) return patch(index, { op, value: asYesNo(op, value, props.catalog) });
  patch(index, { op, value: Array.isArray(value) ? value.map((one) => heldFor(op, one)) : heldFor(op, value) });
}

/** `value` as comparison `op` keeps it: «contains» looks for a text, so a figure with decimals is the text its field
 *  shows; any other compares its number. */
function heldFor(op: Operator, value: unknown): unknown {
  if (op === 'contains') return typeof value === 'number' ? figureText(value, phrasing.value.locale) : value;
  return isDecimalText(value) ? readValue(value, phrasing.value.locale) : value;
}

function setText(index: number, text: string): void {
  const { op } = rows.value[index];
  const read = (one: string): unknown => readValue(one, phrasing.value.locale);
  if (op === 'in') return patch(index, { value: separated(text).map(read), typed: text });
  patch(index, { value: op === 'contains' ? text : read(text), typed: text });
}

function shown(row: Row): string {
  if (row.typed !== undefined) return row.typed;
  const { locale } = phrasing.value;
  if (Array.isArray(row.value)) return joined(row.value.map((one) => figureText(one, locale)));
  if (row.value === undefined || row.value === null) return '';
  // A figure that reads two ways shows as typed: written in the language's mark, «1.000» would read 1.
  return row.op === 'contains' || twoWaysText(String(row.value), locale) ? String(row.value) : figureText(row.value, locale);
}

/** Whether the value is another datum (a single path), painted as a pill instead of a box to type in. */
function comparesWithDatum(row: ConditionRow): boolean {
  return row.op !== 'exists' && row.op !== 'in' && isPath(row.value);
}

async function insert(index: number): Promise<void> {
  const path = await props.pick?.();
  if (path) patch(index, { value: path });
}

/** Takes the other datum out of row `index`: a yes-or-no datum is compared with Yes again. */
function takeOut(index: number): void {
  patch(index, { value: isYesNo(rows.value[index].path) ? true : '' });
}

function add(): void {
  send(withRow(rows.value, { path: '', op: 'eq', value: '' }));
}

function remove(index: number): void {
  send(withoutRow(rows.value, index));
}

/** Whether row `row`'s datum is one an app puts a condition on. */
const locked = (row: ConditionRow): boolean => !!row.path && !!props.lockedBy?.paths.includes(row.path);
</script>

<template>
  <div class="flow-conditions">
    <NoDataNote
      v-if="rows.length"
      :choices="choices"
      :testid="testid"
    />
    <div
      v-for="(row, index) in rows"
      :key="index"
      class="flow-conditions__row"
      :data-testid="`${testid}-row-${index}`"
    >
      <IonSelect
        :data-testid="`${testid}-path-${index}`"
        :value="row.path"
        :label="$t('flow.steps.data')"
        label-placement="floating"
        fill="outline"
        mode="md"
        interface="popover"
        :interface-options="WRAPPED_LIST"
        :disabled="locked(row) || !paths.length"
        :error-text="row.path || !paths.length ? undefined : error"
        :class="{ 'ion-invalid ion-touched': !row.path && !!error }"
        @ion-change="setPath(index, String($event.detail.value))"
      >
        <IonSelectOption
          v-for="path in paths"
          :key="path"
          :value="path"
        >
          {{ pathLabel(path, { steps, catalog, p: phrasing }) }}
        </IonSelectOption>
      </IonSelect>
      <IonSelect
        :data-testid="`${testid}-op-${index}`"
        :value="row.op"
        :label="$t('flow.steps.is')"
        label-placement="floating"
        fill="outline"
        mode="md"
        interface="popover"
        @ion-change="setOp(index, $event.detail.value as Operator)"
      >
        <IonSelectOption
          v-for="op in OPERATORS"
          :key="op"
          :value="op"
        >
          {{ $t(`flow.steps.operators.${op}`) }}
        </IonSelectOption>
      </IonSelect>
      <div class="flow-conditions__value">
        <IonSelect
          v-if="asksYesNo(row)"
          :data-testid="`${testid}-value-${index}`"
          :value="chosenYesNo(row, catalog)"
          :multiple="row.op === 'in'"
          :label="$t('flow.steps.value')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          @ion-change="choose(index, $event.detail.value)"
        >
          <IonSelectOption
            v-for="option in yesNo"
            :key="String(option.value)"
            :value="String(option.value)"
          >
            {{ option.label }}
          </IonSelectOption>
        </IonSelect>
        <span
          v-else-if="comparesWithDatum(row)"
          class="flow-conditions__pill"
        >
          <span :data-testid="`${testid}-pill-${index}`">{{ pathLabel(String(row.value), { steps, catalog, p: phrasing }) }}</span>
          <button
            type="button"
            class="flow-conditions__unpill"
            :aria-label="$t('flow.steps.removeData')"
            :title="$t('flow.steps.removeData')"
            :data-testid="`${testid}-unpill-${index}`"
            @click="takeOut(index)"
          >
            <HubIcon name="ion:close-outline" />
          </button>
        </span>
        <IonSelect
          v-else-if="listed(row)"
          :data-testid="`${testid}-value-${index}`"
          :value="row.value"
          :multiple="row.op === 'in'"
          :label="$t('flow.steps.value')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          :interface-options="WRAPPED_LIST"
          @ion-change="patch(index, { value: $event.detail.value })"
        >
          <IonSelectOption
            v-for="choice in listed(row)"
            :key="choice.value"
            :value="choice.value"
          >
            {{ choice.label }}
          </IonSelectOption>
        </IonSelect>
        <IonInput
          v-else
          :data-testid="`${testid}-value-${index}`"
          :value="shown(row)"
          :label="$t('flow.steps.value')"
          label-placement="floating"
          fill="outline"
          mode="md"
          @ion-input="setText(index, String($event.detail.value ?? ''))"
        />
        <InsertButton
          v-if="pick && !asksYesNo(row) && row.op !== 'in'"
          class="flow-conditions__insert"
          :data-testid="`${testid}-insert-${index}`"
          @click="insert(index)"
        />
        <span
          v-if="row.op === 'in' && !asksYesNo(row) && !listed(row)"
          class="flow-conditions__hint"
          :data-testid="`${testid}-hint-${index}`"
        >{{ $t('flow.steps.inHint') }}</span>
        <span
          v-if="locked(row)"
          class="flow-conditions__hint"
          :data-testid="`${testid}-locked-${index}`"
        >{{ $t('flow.recipes.setByApp', { app: lockedBy?.app }) }}</span>
      </div>
      <IonButton
        v-if="!locked(row)"
        fill="clear"
        color="medium"
        :data-testid="`${testid}-remove-${index}`"
        :aria-label="$t('flow.steps.removeCondition')"
        :title="$t('flow.steps.removeCondition')"
        @click="remove(index)"
      >
        <HubIcon
          slot="icon-only"
          name="ion:close-outline"
        />
      </IonButton>
      <NotBroughtNote
        class="flow-conditions__note"
        :paths="notBrought([row.path, row.value])"
        :steps="steps"
        :catalog="catalog"
        :data-testid="`${testid}-unbrought-${index}`"
      />
    </div>
    <span
      v-if="error && (!paths.length || rows.every((row) => row.path))"
      class="flow-conditions__reason"
      :data-testid="`${testid}-reason`"
    >{{ error }}</span>
    <IonButton
      size="small"
      fill="outline"
      mode="md"
      :data-testid="`${testid}-add`"
      @click="add"
    >
      <HubIcon
        slot="start"
        name="ion:add-outline"
      />{{ $t('flow.steps.addCondition') }}
    </IonButton>
  </div>
</template>

<style scoped>
/* The row's columns go by the width of the rows' own box, not the window's: beside the docked assistant a tablet leaves
   the step a phone's width, and four columns there split «mayor» over two lines. */
.flow-conditions {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  align-items: stretch;
}
.flow-conditions > ion-button {
  align-self: flex-start;
}
.flow-conditions__row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.4rem;
  align-items: start;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--ep-border);
}
@container (min-width: 560px) {
  .flow-conditions__row {
    grid-template-columns: 1.2fr 0.9fr 1.2fr auto;
  }
}
.flow-conditions__value {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.flow-conditions__pill {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 0.2rem;
  max-width: 100%;
  min-height: 2.6rem;
  padding: 0.15rem 0.2rem 0.15rem 0.7rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ion-color-primary) 14%, transparent);
  color: var(--ion-color-primary-shade, var(--ion-color-primary));
  font-size: 0.85rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.flow-conditions__unpill {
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
.flow-conditions__unpill {
  min-width: 2rem;
  justify-content: center;
  border-radius: 999px;
}
.flow-conditions__insert {
  align-self: flex-start;
}
.flow-conditions__hint {
  font-size: 0.78rem;
  color: var(--ep-text-muted);
}
.flow-conditions__note {
  grid-column: 1 / -1;
}
.flow-conditions__reason {
  font-size: 0.82rem;
  color: var(--ion-color-danger);
}
</style>

<style>
/* These lists are popovers outside this component: a long name wraps, never cut with «…» (two
   «1. Read an appointment › Customer n…» could not be told apart). */
ion-popover.flow-conditions__wrapped-list ion-radio::part(label),
ion-popover.flow-conditions__wrapped-list ion-checkbox::part(label) {
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>
