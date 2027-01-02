<script setup lang="ts">
// ATTENDANCE-F08: «Correct working day», the old correction dialog. The clock-in and the clock-out in
// business time (a day and a time each; an empty clock-out reopens the day) and a mandatory reason. What the
// screen can judge it judges first (a clock-out after the clock-in and with both its day and time, a reason of at
// least 3); the rest (an overlap with another day of the person, a second open day, a time in the future) is the
// server's, and its refusal stays here. An untouched time keeps the stored instant to the second; a changed one is
// sent as the business's wall clock, which the server reads in the business's zone: so it cannot be saved
// until the business says its zone, nor a time written on another clock be sent as if it were on that one.
// When the zone cannot be read the dialog says so: a save button that stays off with no reason is a dead end.
import { DateTimeField, FormModal, type FormModalError, InlineFeedback } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { IonTextarea } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';

import { judged } from '../../../../base/frontend/lib/judged';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useBusinessClock } from '../../../../base/frontend/lib/zone';
import { useLocale, useT } from '../composables/useT';
import { formatDay, toLocalInput } from '../lib/time';
import type { RecordOut } from '../../../../frontend/generated/operation-types/attendance';

const props = defineProps<{
  /** The day being corrected; `null` while no row asked. */
  record: RecordOut | null;
  /** The person's name heads the dialog when the screen shows the team. */
  team?: boolean;
}>();

const emit = defineEmits<{ corrected: [day: RecordOut] }>();

const open = defineModel<boolean>('open', { default: false });

const t = useT();
const locale = useLocale();
const { run, error, pending } = useCommand('attendance.record.correct');
const { zone, unread } = useBusinessClock();
/** What the last save was refused for here, before sending. */
const local = shallowRef<FormModalError | null>(null);
/** That first, then the command's refusal. */
const problem = computed(() => local.value ?? error.value);

const clockIn = ref('');
const clockOut = ref('');
/** Only the day or only the time of the clock-out is picked: no empty clock-out, which would reopen the day. */
const clockOutHalf = ref(false);
const reason = ref('');

// Each opening starts from the day as it is.
watch(
  open,
  (isOpen) => {
    if (!isOpen || !props.record) return;
    clockIn.value = toLocalInput(props.record.clock_in_at, zone.value);
    clockOut.value = props.record.clock_out_at ? toLocalInput(props.record.clock_out_at, zone.value) : '';
    clockOutHalf.value = false;
    reason.value = '';
    local.value = null;
    error.value = null;
  },
  { immediate: true },
);

// A time still showing the stored one follows the business's clock when it answers or changes; a typed one stays.
watch(zone, (next, previous) => {
  const day = props.record;
  if (!open.value || !day) return;
  if (clockIn.value === toLocalInput(day.clock_in_at, previous)) clockIn.value = toLocalInput(day.clock_in_at, next);
  if (day.clock_out_at && clockOut.value === toLocalInput(day.clock_out_at, previous)) clockOut.value = toLocalInput(day.clock_out_at, next);
});

const heading = computed(() => {
  const day = props.record;
  if (!day) return '';
  const parts = [formatDay(day.work_date, locale.value), t(`attendance.status.${day.status}`)];
  return (props.team ? [day.member_name, ...parts] : parts).join(' · ');
});

const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

/** The stored instant when the field still shows it; else what was typed (business wall clock). */
function instant(typed: string, stored: string | null): string {
  return stored && typed === toLocalInput(stored, zone.value) ? stored : typed;
}

async function save(): Promise<void> {
  const day = props.record;
  if (!day) return;
  const problems: Record<string, string> = {};
  const start = clockIn.value.trim();
  const end = clockOut.value.trim();
  if (!start) problems.clock_in_at = t('attendance.correct.invalidClockIn');
  else if (end && end <= start) problems.clock_out_at = t('attendance.correct.invalidCorrection');
  if (clockOutHalf.value) problems.clock_out_at = t('attendance.correct.halfClockOut');
  const why = reason.value.trim();
  if (why.length < 3) problems.reason = t('attendance.correct.reasonRequired');
  local.value = judged(problems);
  if (local.value) return;
  try {
    const corrected = await run({
      record_id: day.id,
      clock_in_at: instant(start, day.clock_in_at),
      clock_out_at: end ? instant(end, day.clock_out_at) : null,
      reason: why,
    });
    emit('corrected', corrected);
  } catch {
    return; // `error` holds it and the dialog paints it.
  }
  open.value = false;
}

// What would be sent, so the business's clock answering after it opened is not a change of the person's.
const canDismiss = useUnsavedFormOnOpen(
  'attendance-correct',
  () => ({
    clockIn: instant(clockIn.value, props.record?.clock_in_at ?? null),
    clockOut: instant(clockOut.value, props.record?.clock_out_at ?? null),
    reason: reason.value,
  }),
  open,
);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="attendance-correct"
    :title="$t('attendance.correct.title')"
    :submit-label="$t('attendance.correct.save')"
    submit-icon="ion:create-outline"
    :pending="pending"
    :submit-disabled="!zone"
    :error="problem"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <p
        class="attendance-correct__day"
        data-testid="attendance-correct-day"
      >
        {{ heading }}
      </p>
      <InlineFeedback
        v-if="unread"
        class="attendance-correct__unread"
        tone="danger"
        data-testid="attendance-correct-zone-unread"
      >
        {{ $t('attendance.correct.zoneUnread') }}
      </InlineFeedback>
      <DateTimeField
        v-model="clockIn"
        class="attendance-correct__when"
        testid="attendance-correct-clock_in"
        :label="$t('attendance.correct.clockIn')"
        name="clock_in_at"
        :error-text="fieldErrors.clock_in_at"
      />
      <DateTimeField
        v-model="clockOut"
        class="attendance-correct__when"
        testid="attendance-correct-clock_out"
        :label="$t('attendance.correct.clockOut')"
        :helper-text="$t('attendance.correct.clockOutHelper')"
        name="clock_out_at"
        :error-text="fieldErrors.clock_out_at"
        @incomplete="clockOutHalf = $event"
      />
      <ion-textarea
        data-testid="attendance-correct-reason"
        :value="reason"
        :label="$t('attendance.correct.reason')"
        :helper-text="$t('attendance.correct.reasonHelper')"
        label-placement="floating"
        fill="outline"
        mode="md"
        auto-grow
        counter
        :maxlength="500"
        name="reason"
        :error-text="fieldErrors.reason"
        :class="invalid(fieldErrors.reason)"
        @ion-input="reason = text($event.detail.value)"
      />
    </template>
  </FormModal>
</template>

<style scoped>
.attendance-correct__day {
  margin: 0 0 16px;
  font-weight: 600;
}
.attendance-correct__unread,
.attendance-correct__when,
ion-textarea {
  margin-bottom: 14px;
}
</style>
