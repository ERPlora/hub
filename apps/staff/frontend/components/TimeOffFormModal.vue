<script setup lang="ts">
// STAFF-F17 «Registrar una ausencia» (`mode="create"`: whoever manages time off registers anyone's,
// picking the Member in a Combo that searches the server) and STAFF-F24 «Pedir mi propia ausencia» (`mode="request"`: one's own, no Member).
// The old form: Type (Vacation to begin with), From, To, Full day and, when off, the hours, and
// Reason. The server judges (an overlap is its 409; a bad range, its 422 under the field); the dialog
// keeps what was typed. The new request comes back through the stream, Pending.
import { Combo, type ComboOption, DateField, FormModal, missingOf, TimeField } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { IonSelect, IonSelectOption, IonTextarea, IonToggle } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { useT } from '../composables/useT';
import { LEAVE_TYPES } from '../lib/enums';
import { asCombo, memberSearch } from '../lib/pickers';
import type { TimeOffRequestIn, TimeOffOut } from '../../../../frontend/generated/operation-types/staff';

const props = defineProps<{
  /** `create`: anyone's, with Member; `request`: one's own. */
  mode: 'create' | 'request';
}>();

const open = defineModel<boolean>('open', { default: false });

const canDismiss = useUnsavedFormOnOpen('staff-time-off-form', () => form.value, open);

interface TimeOffForm {
  member_id: string;
  member_name: string;
  leave_type: TimeOffOut['leave_type'];
  start_date: string;
  end_date: string;
  is_full_day: boolean;
  start_time: string;
  end_time: string;
  reason: string;
}

const blank = (): TimeOffForm => ({
  member_id: '',
  member_name: '',
  leave_type: 'vacation',
  start_date: '',
  end_date: '',
  is_full_day: true,
  start_time: '',
  end_time: '',
  reason: '',
});

const t = useT();
const client = useLiveClient();
const findMembers = asCombo(memberSearch(client));
const form = ref<TimeOffForm>(blank());
const memberChoice = computed<ComboOption | null>(() => (form.value.member_id ? { id: form.value.member_id, label: form.value.member_name } : null));
const creation = useCommand('staff.time_off.create');
const request = useCommand('staff.time_off.request');
const forAnyone = computed(() => props.mode === 'create');
const pending = computed(() => creation.pending.value || request.pending.value);
const error = computed(() => (forAnyone.value ? creation.error.value : request.error.value));
const title = computed(() => (forAnyone.value ? t('staff.timeOff.form.titleNew') : t('staff.timeOff.form.titleRequest')));
/** The hours are each day's: said once the time off has more than one. */
const severalDays = computed(() => !!form.value.start_date && form.value.end_date > form.value.start_date);

watch(open, (isOpen) => {
  if (!isOpen) return;
  form.value = blank();
  creation.error.value = null;
  request.error.value = null;
});

function set<K extends keyof TimeOffForm>(field: K, value: TimeOffForm[K]): void {
  form.value = { ...form.value, [field]: value };
}

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

/** The absence as the server takes it: the hours only for part of a day. */
function fields(): TimeOffRequestIn {
  const f = form.value;
  return {
    leave_type: f.leave_type,
    start_date: f.start_date,
    end_date: f.end_date,
    is_full_day: f.is_full_day,
    ...(f.is_full_day ? {} : { start_time: f.start_time || null, end_time: f.end_time || null }),
    reason: f.reason.trim(),
  };
}

async function save(): Promise<void> {
  try {
    if (forAnyone.value) await creation.run({ member_id: form.value.member_id, ...fields() });
    else await request.run(fields());
  } catch {
    return; // The dialog paints the error; what was typed stays.
  }
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="staff-time-off-form"
    :title="title"
    :pending="pending"
    :error="error"
    :ranges="[['start_date', 'end_date'], ['start_time', 'end_time']]"
    :missing="missingOf({ member_id: !forAnyone || form.member_id, start_date: form.start_date, end_date: form.end_date })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="staff-time-off-form"
      >
        <Combo
          v-if="forAnyone"
          testid="staff-time-off-form-member_id"
          name="member_id"
          :model-value="memberChoice"
          :label="$t('staff.timeOff.form.member')"
          :search="findMembers"
          :empty-label="$t('staff.noResults')"
          :clearable="false"
          :error-text="fieldErrors.member_id ?? fieldErrors.member"
          @update:model-value="(option: ComboOption | null) => (form = { ...form, member_id: option?.id ?? '', member_name: option?.label ?? '' })"
        />
        <ion-select
          data-testid="staff-time-off-form-leave_type"
          name="leave_type"
          :value="form.leave_type"
          :label="$t('staff.timeOff.form.type')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          :error-text="fieldErrors.leave_type"
          :class="invalid(fieldErrors.leave_type)"
          @ion-change="set('leave_type', ($event.detail.value || 'vacation') as TimeOffOut['leave_type'])"
        >
          <ion-select-option
            v-for="type in LEAVE_TYPES"
            :key="type"
            :value="type"
          >
            {{ $t(`staff.leaveType.${type}`) }}
          </ion-select-option>
        </ion-select>
        <div class="staff-time-off-form__pair">
          <DateField
            testid="staff-time-off-form-start_date"
            name="start_date"
            :model-value="form.start_date"
            :label="$t('staff.timeOff.form.startDate')"
            required
            :error-text="fieldErrors.start_date"
            @update:model-value="set('start_date', $event)"
          />
          <DateField
            testid="staff-time-off-form-end_date"
            name="end_date"
            :model-value="form.end_date"
            :label="$t('staff.timeOff.form.endDate')"
            required
            :error-text="fieldErrors.end_date"
            @update:model-value="set('end_date', $event)"
          />
        </div>
        <ion-toggle
          data-testid="staff-time-off-form-is_full_day"
          label-placement="end"
          justify="start"
          :checked="form.is_full_day"
          @ion-change="set('is_full_day', $event.detail.checked)"
        >
          {{ $t('staff.timeOff.form.fullDay') }}
        </ion-toggle>
        <div
          v-if="!form.is_full_day"
          class="staff-time-off-form__pair"
        >
          <TimeField
            testid="staff-time-off-form-start_time"
            name="start_time"
            :model-value="form.start_time"
            :label="$t('staff.timeOff.form.startTime')"
            required
            :helper-text="severalDays ? $t('staff.timeOff.form.sameHours') : undefined"
            :error-text="fieldErrors.start_time"
            @update:model-value="set('start_time', $event)"
          />
          <TimeField
            testid="staff-time-off-form-end_time"
            name="end_time"
            :model-value="form.end_time"
            :label="$t('staff.timeOff.form.endTime')"
            required
            :error-text="fieldErrors.end_time"
            @update:model-value="set('end_time', $event)"
          />
        </div>
        <ion-textarea
          data-testid="staff-time-off-form-reason"
          name="reason"
          :value="form.reason"
          :label="$t('staff.timeOff.form.reason')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="500"
          :auto-grow="true"
          :error-text="fieldErrors.reason"
          :class="invalid(fieldErrors.reason)"
          @ion-input="set('reason', text($event.detail.value))"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.staff-time-off-form {
  display: grid;
  gap: 14px;
}
.staff-time-off-form__pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: 10px;
}
</style>
