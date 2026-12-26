<script setup lang="ts">
// «Which data?» (WORKBOOK FLOW-F11; the old module's `erp-flows-field-picker`): the one picker the editor
// shares. The data a step can insert are offered grouped by where they come from — what started the
// automation, with a real example of this business beside each, and what each earlier action or read
// leaves — and are chosen, never typed. A list is never offered: a path cannot index one. It follows what the
// editor knows (hub#969): «Loading…» until the catalog of actions is in, never «nothing to insert» meanwhile; a
// catalog that could not be read is said here too, with «Retry», since the dialog covers the editor's own notice.
// Without data of what starts the automation, `NoDataNote` says why.
import { formatDateTime } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonButtons, IonContent, IonHeader, IonItem, IonList, IonModal, IonNote, IonTitle, IonToolbar } from '@ionic/vue';
import { computed } from 'vue';

import { usePhrasing } from '../composables/usePhrasing';
import { useTriggerEvent } from '../composables/useTriggerEvent';
import { yesNoLabel } from '../lib/choices';
import type { DataChoice } from '../lib/document';
import { figureText } from '../lib/figures';
import { datumChoices, formatDate, pathLabel } from '../lib/phrasing';
import { isRecordId } from '../lib/recordId';
import type { CatalogOut } from '../operations/catalog';
import type { Step } from '../operations/document';
import CatalogError from './CatalogError.vue';
import LoadingNote from './LoadingNote.vue';
import NoDataNote from './NoDataNote.vue';

const props = defineProps<{
  open: boolean;
  choices: readonly DataChoice[];
  steps: readonly Step[];
  catalog: CatalogOut | null;
  /** The catalog is still being read: what the earlier steps leave is not known yet. */
  loading?: boolean;
  /** The catalog could not be read. */
  error?: unknown;
}>();
const emit = defineEmits<{ pick: [path: string]; 'update:open': [open: boolean]; retry: [] }>();
const phrasing = usePhrasing();
const event = useTriggerEvent();

const groups = computed(() => {
  const out: { id: string; choices: DataChoice[] }[] = [];
  for (const choice of props.choices) {
    const group = out.find((candidate) => candidate.id === choice.group);
    if (group) group.choices.push(choice);
    else out.push({ id: choice.group, choices: [choice] });
  }
  return out;
});

function heading(group: string): string {
  if (group === 'input') return phrasing.value.t('flow.picker.input');
  if (group === 'secret') return phrasing.value.t('flow.picker.secrets');
  if (group === 'run') return phrasing.value.t('flow.picker.run');
  return phrasing.value.t('flow.picker.step', { n: props.steps.findIndex((step) => step.id === group) + 1 });
}

/** A moment as a datum keeps it (`2026-11-27T23:38:51+00:00`): said at the business's clock. */
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
/** A day without an hour (`2026-12-26`): the same day in every time zone. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The example of a datum as the screen says it: a yes or a no in words, a value of a list by its words, a moment
 *  at the business's clock, a day as the question says it; an empty one, or the reference of a record, has none. */
function example({ path, example: value }: DataChoice): string {
  if (value === undefined || value === null || value === '' || isRecordId(value)) return '';
  const p = phrasing.value;
  const listed = datumChoices(path, { steps: props.steps, catalog: props.catalog, event: event.value })?.find((choice) => choice.value === value);
  let said: string;
  if (listed) said = listed.label;
  else if (typeof value === 'boolean') said = yesNoLabel(value, p);
  else if (typeof value === 'string' && MOMENT.test(value)) said = formatDate(value, p.locale, p.timeZone);
  else if (typeof value === 'string' && DAY.test(value)) said = formatDateTime(value, p.locale, { only: 'day', timeZone: p.timeZone });
  else said = typeof value === 'object' ? JSON.stringify(value) : figureText(value, p.locale);
  return p.t('flow.picker.example', { value: said });
}

function choose(path: string): void {
  emit('pick', path);
  emit('update:open', false);
}
</script>

<template>
  <IonModal
    :is-open="open"
    data-testid="flow-picker"
    @did-dismiss="emit('update:open', false)"
  >
    <IonHeader>
      <IonToolbar>
        <IonTitle>{{ $t('flow.picker.title') }}</IonTitle>
        <IonButtons slot="end">
          <IonButton
            data-testid="flow-picker-close"
            :aria-label="$t('flow.picker.close')"
            :title="$t('flow.picker.close')"
            @click="emit('update:open', false)"
          >
            <HubIcon
              slot="icon-only"
              name="ion:close-outline"
            />
          </IonButton>
        </IonButtons>
      </IonToolbar>
    </IonHeader>
    <IonContent class="ion-padding">
      <LoadingNote
        v-if="loading"
        data-testid="flow-picker-loading"
      />
      <template v-else>
        <CatalogError
          v-if="error"
          :error="error"
          testid="flow-picker"
          @retry="emit('retry')"
        />
        <NoDataNote
          v-else
          :choices="choices"
          testid="flow-picker"
        />
        <IonList
          v-for="group in groups"
          :key="group.id"
        >
          <h3
            class="flow-picker__group"
            :data-testid="`flow-picker-group-${group.id}`"
          >
            {{ heading(group.id) }}
          </h3>
          <IonItem
            v-for="choice in group.choices"
            :key="choice.path"
            button
            :detail="false"
            :data-testid="`flow-picker-${choice.path}`"
            @click="choose(choice.path)"
          >
            <span class="flow-picker__label">{{ pathLabel(choice.path, { steps, catalog, p: phrasing }) }}</span>
            <IonNote
              v-if="example(choice)"
              slot="end"
            >
              {{ example(choice) }}
            </IonNote>
          </IonItem>
        </IonList>
      </template>
    </IonContent>
  </IonModal>
</template>

<style scoped>
.flow-picker__group {
  margin: 0.75rem 0 0.25rem;
  font-size: 0.78rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--ep-text-muted);
}
.flow-picker__label {
  flex: 1 1 auto;
}
</style>
