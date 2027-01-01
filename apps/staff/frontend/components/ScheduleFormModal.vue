<script setup lang="ts">
// STAFF-F13 «Crear el horario semanal» and STAFF-F14 «Editar un horario»: the old panel as a dialog —
// Schedule (name; empty, the server's «Regular schedule»), Effective from, Effective until, Default and
// the week, one row per weekday: «works» and Start «to» End «break» Start «to» End, or «Off». New
// proposes Monday to Friday with the business's default working day (`staff.settings.get`, followed
// live; until it arrives, its own defaults, and a week not changed yet takes it when it does) and sends
// `staff.schedule.create` for the member; editing sends
// `staff.schedule.update`, which replaces the whole week. The server judges: a day's problem goes under
// that day's row (its `days.<i>` named back to the weekday), a week without working days on the week, and
// each goes as soon as the person changes that day or the week. When its answer to a new schedule is lost, the
// dialog says so, and pressing again is the same attempt, which never gives the person the schedule twice.
import { DateField, FormModal, InlineFeedback, TimeField } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { IonCheckbox, IonInput } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';

import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';

import { useT } from '../composables/useT';
import {
  blankScheduleForm,
  dayKey,
  daysPayload,
  DEFAULT_WORKDAY,
  refusalByDay,
  type ScheduleForm,
  scheduleFormFromRecord,
  type WeekRow,
  workdayFromSettings,
} from '../lib/scheduleForm';
import type { DayIn, ScheduleOut } from '../../../../frontend/generated/operation-types/staff';

const props = withDefaults(
  defineProps<{
    /** Whose schedule. */
    memberId: string;
    /** The schedule being edited; `null` = «New». */
    schedule: ScheduleOut | null;
    /** A new one starts as «Default»: only when the member has no default schedule yet. */
    proposeDefault?: boolean;
    /** The schedule is open at its own address: «Copy link», and the whole screen on a phone. */
    copyLink?: boolean;
  }>(),
  { proposeDefault: true },
);

const open = defineModel<boolean>('open', { default: false });

const t = useT();
/** The business's default working day (Staff › Settings, STAFF-F22): what a new week proposes. */
const { data: settings } = useLive('staff.settings.get', {});
const workday = computed(() => (settings.value ? workdayFromSettings(settings.value) : DEFAULT_WORKDAY));
const form = ref<ScheduleForm>(blankScheduleForm({ isDefault: true }));
/** The form as the window proposed it: a way out asks only once the person changed something since. */
const proposed = ref<ScheduleForm>(form.value);
const canDismiss = useUnsavedForm('staff-schedule-form', () => (open.value ? form.value : proposed.value), proposed);
const propose = (): ScheduleForm =>
  props.schedule
    ? scheduleFormFromRecord(props.schedule, workday.value)
    : blankScheduleForm({ isDefault: props.proposeDefault, workday: workday.value });
// On a slow connection the window can open before the settings answer.
watch(workday, () => {
  if (JSON.stringify(form.value.week) !== JSON.stringify(proposed.value.week)) return;
  const { week } = propose();
  form.value = { ...form.value, week };
  proposed.value = { ...proposed.value, week };
});
/** The days of the last save: the server names a day by its position among them. */
const sentDays = shallowRef<DayIn[]>([]);
const creation = useAttemptedWrite('staff.schedule.create', 'staff-schedule', () => t('staff.schedules.form.unknown'));
const update = useCommand('staff.schedule.update');
const pending = computed(() => creation.pending.value || update.pending.value);
const error = computed(() => refusalByDay(props.schedule ? update.error.value : creation.error.value));
/** The key of a day's refusal. Every control of that day carries it as its `name`, so FormModal takes the day's
 *  reason away as soon as the person changes any of them. */
const dayKeyOf = (weekday: number): string | undefined => dayKey(weekday, sentDays.value);
/** What the refusal still says of a day. */
function dayReason(fieldErrors: Readonly<Record<string, string>>, weekday: number): string | undefined {
  const key = dayKeyOf(weekday);
  return key === undefined ? undefined : fieldErrors[key];
}
/** A week without working days is refused on top of the week: a change to the week takes it away. */
const weekChanged = useGroupChange('weekGroup');
const title = computed(() => (props.schedule ? t('staff.schedules.form.titleEdit', { name: props.schedule.name }) : t('staff.schedules.form.titleNew')));

watch(
  () => [open.value, props.schedule?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    form.value = proposed.value = propose();
    sentDays.value = [];
    creation.start();
    update.error.value = null;
  },
  { immediate: true },
);

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

function setDay(weekday: number, change: Partial<WeekRow>): void {
  form.value = { ...form.value, week: form.value.week.map((day) => (day.weekday === weekday ? { ...day, ...change } : day)) };
  weekChanged();
}

async function save(): Promise<void> {
  const f = form.value;
  const days = daysPayload(f.week);
  sentDays.value = days;
  const common = {
    name: f.name.trim(),
    is_default: f.is_default,
    effective_from: f.effective_from || null,
    effective_until: f.effective_until || null,
    days,
  };
  try {
    if (props.schedule) await update.run({ id: props.schedule.id, ...common });
    else await creation.run({ member_id: props.memberId, ...common });
  } catch {
    return; // The dialog paints the error; what was typed stays.
  }
  open.value = false;
}

/** The four hour fields of a working day: its start and end are needed, its break may be left empty. */
const HOURS = [
  { part: 'start', key: 'start', label: 'staff.schedules.form.start', after: 'staff.schedules.form.sepTo', required: true },
  { part: 'end', key: 'end', label: 'staff.schedules.form.end', after: 'staff.schedules.form.sepBreak', required: true },
  { part: 'break_start', key: 'breakStart', label: 'staff.schedules.form.breakStart', after: 'staff.schedules.form.sepTo', required: false },
  { part: 'break_end', key: 'breakEnd', label: 'staff.schedules.form.breakEnd', after: '', required: false },
] as const;
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="staff-schedule-form"
    :copy-link="copyLink"
    :phone-layout="copyLink ? 'fullscreen' : 'sheet'"
    :title="title"
    :submit-label="schedule ? $t('staff.save') : $t('staff.schedules.form.create')"
    :pending="pending"
    :error="error"
    :ranges="[['effective_from', 'effective_until']]"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="staff-schedule-form"
      >
        <ion-input
          data-testid="staff-schedule-form-name"
          name="name"
          :value="form.name"
          :label="$t('staff.schedules.form.name')"
          :placeholder="$t('staff.schedules.form.namePlaceholder')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="100"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
          @ion-input="form = { ...form, name: text($event.detail.value) }"
        />
        <div class="staff-schedule-form__pair">
          <DateField
            testid="staff-schedule-form-effective_from"
            name="effective_from"
            :model-value="form.effective_from"
            :label="$t('staff.schedules.form.effectiveFrom')"
            :error-text="fieldErrors.effective_from"
            @update:model-value="form = { ...form, effective_from: $event }"
          />
          <DateField
            testid="staff-schedule-form-effective_until"
            name="effective_until"
            :model-value="form.effective_until"
            :label="$t('staff.schedules.form.effectiveUntil')"
            :error-text="fieldErrors.effective_until"
            @update:model-value="form = { ...form, effective_until: $event }"
          />
        </div>
        <ion-checkbox
          data-testid="staff-schedule-form-is_default"
          label-placement="end"
          justify="start"
          :checked="form.is_default"
          @ion-change="form = { ...form, is_default: $event.detail.checked }"
        >
          {{ $t('staff.schedules.form.isDefault') }}
        </ion-checkbox>
        <FieldGroup
          ref="weekGroup"
          name="days"
          class="staff-week"
        >
          <legend class="staff-week__legend">
            {{ $t('staff.schedules.form.week') }}
          </legend>
          <InlineFeedback
            v-if="fieldErrors.days"
            tone="danger"
            data-testid="staff-schedule-form-week-error"
          >
            {{ fieldErrors.days }}
          </InlineFeedback>
          <div
            v-for="day in form.week"
            :key="day.weekday"
            class="staff-week__day"
            :data-testid="`staff-schedule-form-day-${day.weekday}`"
          >
            <ion-checkbox
              :data-testid="`staff-schedule-form-day-${day.weekday}-working`"
              :name="dayKeyOf(day.weekday)"
              class="staff-week__name"
              label-placement="end"
              justify="start"
              :checked="day.working"
              @ion-change="setDay(day.weekday, { working: $event.detail.checked })"
            >
              {{ $t(`staff.days.long.${day.weekday}`) }}
            </ion-checkbox>
            <div
              v-if="day.working"
              class="staff-week__hours"
            >
              <template
                v-for="hour in HOURS"
                :key="hour.part"
              >
                <TimeField
                  :testid="`staff-schedule-form-day-${day.weekday}-${hour.part}`"
                  :name="dayKeyOf(day.weekday)"
                  class="staff-week__time"
                  :model-value="day[hour.key]"
                  :label="$t(hour.label)"
                  :required="hour.required"
                  @update:model-value="setDay(day.weekday, { [hour.key]: $event })"
                />
                <span
                  v-if="hour.after"
                  class="staff-week__sep"
                >{{ $t(hour.after) }}</span>
              </template>
            </div>
            <span
              v-else
              class="staff-week__sep"
              :data-testid="`staff-schedule-form-day-${day.weekday}-off`"
            >{{ $t('staff.schedules.form.notWorking') }}</span>
            <p
              v-if="dayReason(fieldErrors, day.weekday)"
              class="staff-week__error"
              :data-testid="`staff-schedule-form-day-${day.weekday}-error`"
            >
              {{ dayReason(fieldErrors, day.weekday) }}
            </p>
          </div>
        </FieldGroup>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.staff-schedule-form {
  display: grid;
  gap: 14px;
}
.staff-schedule-form__pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: 10px;
}
.staff-week {
  display: grid;
  gap: 10px;
}
.staff-week__legend {
  padding: 0;
  margin-bottom: 4px;
  font-weight: 600;
}
.staff-week__day {
  container-type: inline-size;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  padding-top: 8px;
  border-top: 1px solid var(--ion-border-color, #e5e3dd);
}
/* The day's name is the checkbox label: clickable, and the accessible name of the box. It keeps its whole width, so
   it never breaks; the minimum lines up «Off» on every day in English and Spanish. */
.staff-week__name {
  min-width: 8.5rem;
  font-weight: 600;
}
/* The four hours go two by two in columns: start · «to» · end · «break», then the break's start · «to» · end. The
   fields share what the words leave instead of a fixed width, so «Inicio descanso» reads whole. */
.staff-week__hours {
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
}
/* On a narrow phone «break» takes a line of its own between the two pairs, so the fields keep room for their hour. */
@container (max-width: 21rem) {
  .staff-week__hours {
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  }
  .staff-week__hours > .staff-week__sep:nth-child(4) {
    grid-column: 1 / -1;
  }
  /* «12:00 PM» and its clock fit: the hour fields' own padding narrows. */
  .staff-week__time :deep(ion-input) {
    --padding-start: 10px;
    --padding-end: 6px;
  }
}
.staff-week__sep {
  color: var(--ion-color-medium-shade, #5f5f5f);
  font-size: 0.85rem;
}
.staff-week__error {
  flex-basis: 100%;
  margin: 0;
  color: var(--ion-color-danger, #c5000f);
  font-size: 0.85rem;
}
</style>
