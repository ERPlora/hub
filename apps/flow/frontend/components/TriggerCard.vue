<script setup lang="ts">
// «When this happens…» (WORKBOOK FLOW-F10; the old editor's trigger node): the first card of the column
// says in one sentence when the automation starts and opens to choose it. Something happens — one of
// the events of this business (`flow.catalog.read`), in words, grouped by app and searchable, with
// «Only when…» on what it brings —; a schedule (every day, week or month at a time, in the business's
// time zone); once at a date and time; or only by hand. The server's refusals show by their field.
import { Combo, type ComboOption, DateTimeField, DecimalInput, serverWhole, TimeField } from '@erplora/ui/components';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import { useNotBrought } from '../composables/useNotBrought';
import { usePhrasing } from '../composables/usePhrasing';
import { catalogOptions } from '../lib/catalogOptions';
import type { Condition, DataChoice, Step, Trigger } from '../lib/document';
import { instantOf, localOf } from '../lib/moments';
import type { CatalogOut, FixedByAppOut, FlowOut } from '../../../../frontend/generated/operation-types/flow';
import { describeTrigger, eventLabel } from '../lib/phrasing';
import ConditionRows from './ConditionRows.vue';

const props = defineProps<{
  modelValue: Trigger;
  open: boolean;
  catalog: CatalogOut | null;
  /** What the event brings, for «Only when…» (from a real one). */
  choices: readonly DataChoice[];
  steps: readonly Step[];
  /** The server's refusals by field (`trigger.event`, `trigger.at`, `trigger.time`, `trigger`). */
  errors: Readonly<Record<string, string>>;
  /** Opens the editor's picker on what the event brings, for a comparison with another datum. */
  pick?: () => Promise<string | null>;
  /** What the app of the recipe it was built from fixes (FLOW-F36): its conditions never come off here. */
  fixedByApp?: FixedByAppOut | null;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: Trigger]; toggle: [] }>();
const phrasing = usePhrasing();

const KINDS: readonly FlowOut['trigger']['kind'][] = ['event', 'schedule', 'at', 'manual'];
const trigger = computed(() => props.modelValue);
const notBrought = useNotBrought();
/** Whether its «Only when…» reads what the last such event did not bring: marked in the column, also closed. */
const unbrought = computed(() => trigger.value.kind === 'event' && notBrought(trigger.value.filter).length > 0);

const events = computed<ComboOption[]>(() =>
  catalogOptions(props.catalog?.events ?? [], (name) => eventLabel(name, props.catalog, phrasing.value), phrasing.value.locale),
);

/** The app, off in this business, of the event a saved trigger names: it is missing from the list for that (hub#1054). */
const offApp = computed(() => {
  const value = trigger.value;
  if (value.kind !== 'event' || !value.event || props.catalog?.events.some((event) => event.name === value.event)) return undefined;
  const app = value.event.split('.', 1)[0];
  return props.catalog?.off_apps?.find((off) => off.app === app);
});

const chosenEvent = computed<ComboOption | null>(() => {
  const value = trigger.value;
  if (value.kind !== 'event' || !value.event) return null;
  return events.value.find((option) => option.id === value.event) ?? { id: value.event, label: eventLabel(value.event, props.catalog, phrasing.value) };
});

function setKind(kind: FlowOut['trigger']['kind']): void {
  if (kind === trigger.value.kind) return;
  if (kind === 'event') emit('update:modelValue', { kind, event: '' });
  else if (kind === 'schedule') emit('update:modelValue', { kind, every: 'day', time: '09:00' });
  else if (kind === 'at') emit('update:modelValue', { kind, at: '' });
  else emit('update:modelValue', { kind: 'manual' });
}

function setEvent(option: ComboOption | null): void {
  const value = trigger.value;
  if (value.kind !== 'event') return;
  emit('update:modelValue', { ...value, event: option?.id ?? '' });
}

function setFilter(filter: Condition): void {
  const value = trigger.value;
  if (value.kind !== 'event') return;
  emit('update:modelValue', { ...value, filter });
}

type Schedule = Extract<Trigger, { kind: 'schedule' }>;

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** The day the select chose, Monday 0 … Sunday 6. */
const weekdayOf = (value: unknown): Schedule['weekday'] => WEEKDAYS.find((day) => String(day) === String(value));

function setSchedule(change: Partial<Pick<Schedule, 'every' | 'weekday' | 'day' | 'time'>>): void {
  const value = trigger.value;
  if (value.kind !== 'schedule') return;
  const every = change.every ?? value.every;
  const next: Trigger = { kind: 'schedule', every, time: change.time ?? value.time };
  if (every === 'week') next.weekday = change.weekday ?? value.weekday ?? 0;
  if (every === 'month') next.day = change.day ?? value.day ?? 1;
  emit('update:modelValue', next);
}

/** The ISO instant as its day and time fields hold it (the device's local time). */
const atLocal = computed(() => {
  const value = trigger.value;
  return value.kind === 'at' ? localOf(value.at) : '';
});

function setAt(raw: string): void {
  emit('update:modelValue', { kind: 'at', at: instantOf(raw) });
}

/** The data its app puts a condition on, while it starts on the recipe's event (started otherwise, none). */
const lockedBy = computed(() => {
  const fixed = props.fixedByApp;
  const value = trigger.value;
  if (!fixed?.filter.length || value.kind !== 'event' || value.event !== fixed.event) return null;
  return { app: fixed.app_name, paths: fixed.filter };
});

const generalError = computed(() => props.errors['trigger.at'] ?? props.errors['trigger.time'] ?? props.errors.trigger ?? '');
</script>

<template>
  <div
    :class="['flow-node flow-node--trigger', { 'flow-node--unbrought': unbrought }]"
    data-node="trigger"
  >
    <div class="flow-card">
      <div class="flow-card__row">
        <button
          type="button"
          class="flow-card__open"
          :aria-expanded="open ? 'true' : 'false'"
          data-testid="flow-trigger-open"
          @click="emit('toggle')"
        >
          <span class="flow-card__eyebrow">{{ $t('flow.trigger.when') }}</span>
          <span class="flow-card__title">{{ describeTrigger(trigger, catalog, phrasing) }}</span>
        </button>
      </div>
      <div
        v-if="open"
        class="flow-card__panel"
        data-testid="flow-trigger-panel"
      >
        <IonSelect
          data-testid="flow-trigger-kind"
          :value="trigger.kind"
          :label="$t('flow.trigger.kind')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          @ion-change="setKind($event.detail.value as FlowOut['trigger']['kind'])"
        >
          <IonSelectOption
            v-for="kind in KINDS"
            :key="kind"
            :value="kind"
          >
            {{ $t(`flow.trigger.kinds.${kind}`) }}
          </IonSelectOption>
        </IonSelect>

        <template v-if="trigger.kind === 'event'">
          <Combo
            testid="flow-trigger-event"
            name="trigger.event"
            :model-value="chosenEvent"
            :options="events"
            :label="$t('flow.trigger.chooseEvent')"
            :placeholder="$t('flow.trigger.searchEvent')"
            :error-text="errors['trigger.event'] ?? (offApp ? $t('flow.trigger.appOff', { app: offApp.app_name }) : undefined)"
            :clearable="false"
            @update:model-value="setEvent"
          />
          <div class="flow-card__field">
            <span class="flow-card__label">{{ $t('flow.trigger.onlyWhen') }}</span>
            <span class="flow-card__hint">{{ $t('flow.trigger.onlyWhenHint') }}</span>
            <ConditionRows
              testid="flow-trigger-filter"
              :model-value="trigger.filter"
              :choices="choices"
              :pick="pick"
              :steps="steps"
              :catalog="catalog"
              :locked-by="lockedBy"
              :error="errors['trigger.filter']"
              @update:model-value="setFilter"
            />
          </div>
        </template>

        <template v-else-if="trigger.kind === 'schedule'">
          <IonSelect
            data-testid="flow-trigger-every"
            :value="trigger.every"
            :label="$t('flow.trigger.every')"
            label-placement="floating"
            fill="outline"
            mode="md"
            interface="popover"
            @ion-change="setSchedule({ every: $event.detail.value })"
          >
            <IonSelectOption value="day">
              {{ $t('flow.trigger.everyDay') }}
            </IonSelectOption>
            <IonSelectOption value="week">
              {{ $t('flow.trigger.everyWeek') }}
            </IonSelectOption>
            <IonSelectOption value="month">
              {{ $t('flow.trigger.everyMonth') }}
            </IonSelectOption>
          </IonSelect>
          <IonSelect
            v-if="trigger.every === 'week'"
            data-testid="flow-trigger-weekday"
            :value="trigger.weekday ?? 0"
            :label="$t('flow.trigger.weekday')"
            label-placement="floating"
            fill="outline"
            mode="md"
            interface="popover"
            @ion-change="setSchedule({ weekday: weekdayOf($event.detail.value) })"
          >
            <IonSelectOption
              v-for="n in 7"
              :key="n"
              :value="n - 1"
            >
              {{ $t(`flow.trigger.weekdays.${n - 1}`) }}
            </IonSelectOption>
          </IonSelect>
          <DecimalInput
            v-if="trigger.every === 'month'"
            whole
            testid="flow-trigger-day"
            name="trigger.day"
            :model-value="String(trigger.day ?? 1)"
            :label="$t('flow.trigger.monthDay')"
            :helper-text="$t('flow.trigger.monthDayHint')"
            :error-text="errors['trigger.day']"
            @update:model-value="setSchedule({ day: (serverWhole($event) ?? undefined) as number | undefined })"
          />
          <TimeField
            testid="flow-trigger-time"
            :model-value="trigger.time"
            :label="$t('flow.trigger.time')"
            required
            @update:model-value="setSchedule({ time: $event })"
          />
        </template>

        <DateTimeField
          v-else-if="trigger.kind === 'at'"
          testid="flow-trigger-at"
          :model-value="atLocal"
          :label="$t('flow.trigger.at')"
          required
          @update:model-value="setAt"
        />

        <span
          v-if="generalError"
          class="flow-card__error"
          data-testid="flow-trigger-error"
        >{{ generalError }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped src="./spine.css"></style>
