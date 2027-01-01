<script setup lang="ts">
// HoursEditor — the opening hours of the website's contact section, the way Google Business Profile asks for them:
// the week, Monday first; each day open or closed, and an open day with up to three intervals (opens, closes; a
// closing time earlier than the opening one runs past midnight). `v-model` is the whole week; every change emits a
// new one (lib/hours).
import { OpenHours } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonNote, IonToggle } from '@ionic/vue';

import { useT } from '../composables/useT';
import { errorAt, errorUnder } from '../lib/draft';
import { addInterval, MAX_INTERVALS, removeInterval, setOpen, setTime } from '../lib/hours';
import type { DayHours, Interval } from '../../../../frontend/generated/operation-types/website';

const props = withDefaults(
  defineProps<{
    modelValue: DayHours[];
    disabled?: boolean;
    /** The server's refusal of the website, by field: each reason of these hours is said by what it is about. */
    fields?: Readonly<Record<string, string>>;
  }>(),
  { disabled: false, fields: undefined },
);

const emit = defineEmits<{ 'update:modelValue': [value: DayHours[]] }>();

const t = useT();

const HOURS = 'content.contact.hours';
const intervalError = (row: number, index: number) => errorUnder(props.fields, `${HOURS}.${row}.intervals.${index}`);
/** A reason of the day that is about none of its intervals. */
const dayError = (row: number) => errorAt(props.fields, `${HOURS}.${row}`) ?? errorAt(props.fields, `${HOURS}.${row}.intervals`);

function emitWeek(week: DayHours[]): void {
  if (!props.disabled) emit('update:modelValue', week);
}

const open = (day: DayHours['day'], checked: boolean) => emitWeek(setOpen(props.modelValue, day, checked));
const add = (day: DayHours['day']) => emitWeek(addInterval(props.modelValue, day));
const remove = (day: DayHours['day'], index: number) => emitWeek(removeInterval(props.modelValue, day, index));
const time = (day: DayHours['day'], index: number, edge: keyof Interval, value: unknown) =>
  emitWeek(setTime(props.modelValue, day, index, edge, String(value ?? '')));
</script>

<template>
  <div
    class="wh"
    role="group"
    :aria-label="t('website.hours.label')"
  >
    <div
      v-for="(row, position) in modelValue"
      :key="row.day"
      class="wh-day"
      :data-testid="`website-hours-day-${row.day}`"
    >
      <ion-item lines="none">
        <ion-toggle
          :data-testid="`website-hours-open-${row.day}`"
          :checked="row.intervals.length > 0"
          :disabled="disabled"
          justify="space-between"
          @ion-change="open(row.day, $event.detail.checked)"
        >
          <ion-label>
            <strong>{{ t(`website.hours.days.${row.day}`) }}</strong>
            <ion-note
              v-if="!row.intervals.length"
              class="wh-closed"
            >
              {{ t('website.hours.closed') }}
            </ion-note>
          </ion-label>
        </ion-toggle>
      </ion-item>
      <OpenHours
        v-for="(interval, index) in row.intervals"
        :key="index"
        class="wh-interval"
        :opens="interval.opens"
        :closes="interval.closes"
        :opens-label="t('website.hours.opens')"
        :closes-label="t('website.hours.closes')"
        :remove-label="t('website.hours.remove')"
        :opens-testid="`website-hours-${row.day}-${index}-opens`"
        :closes-testid="`website-hours-${row.day}-${index}-closes`"
        :remove-testid="`website-hours-${row.day}-${index}-remove`"
        :disabled="disabled"
        :error="intervalError(position, index)"
        @opens="time(row.day, index, 'opens', $event)"
        @closes="time(row.day, index, 'closes', $event)"
        @remove="remove(row.day, index)"
      />
      <ion-button
        v-if="row.intervals.length && row.intervals.length < MAX_INTERVALS"
        fill="clear"
        size="small"
        :data-testid="`website-hours-add-${row.day}`"
        :aria-label="t('website.hours.add')"
        :title="t('website.hours.add')"
        :disabled="disabled"
        @click="add(row.day)"
      >
        <HubIcon
          slot="icon-only"
          name="ion:add-outline"
        />
      </ion-button>
      <p
        v-if="dayError(position)"
        class="wh-error"
        role="alert"
        :data-testid="`website-hours-error-${row.day}`"
      >
        {{ dayError(position) }}
      </p>
    </div>
    <p
      v-if="errorAt(fields, HOURS)"
      class="wh-error"
      role="alert"
      data-testid="website-hours-error"
    >
      {{ errorAt(fields, HOURS) }}
    </p>
  </div>
</template>

<style scoped>
.wh {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.wh-day {
  border-bottom: 1px solid var(--ion-color-step-100, #e6e6e6);
  padding-bottom: 4px;
}
.wh-closed {
  margin-inline-start: 8px;
}
.wh-interval {
  margin: 0 16px 8px;
}
.wh-error {
  color: var(--ion-color-danger);
  font-size: 0.875rem;
  margin: 4px 16px;
}
</style>
