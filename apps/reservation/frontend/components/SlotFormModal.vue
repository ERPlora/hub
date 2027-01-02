<script setup lang="ts">
// RESERVATION-F01: «Add slot» — the Day of the week (the weekday of the day on screen first), From, To,
// Max reservations (10) and, optionally, Max guests; «Create slot». The slots of a day never overlap: the
// server says which one it overlaps, on top and under «From».
import { DecimalInput, FormModal, isoTime, missingOf, serverWhole, TimeField } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import type { TimeSlotIn } from '../../../../frontend/generated/operation-types/reservation';
import { useT } from '../composables/useT';
import { WEEKDAYS } from '../lib/weekdays';

const props = defineProps<{ weekday: TimeSlotIn['day_of_week'] }>();
const open = defineModel<boolean>('open', { default: false });

const canDismiss = useUnsavedFormOnOpen('reservation-slot-form', () => ({ day: day.value, start: start.value, end: end.value, max: max.value, maxCovers: maxCovers.value }), open);

const t = useT();
const create = useCommand('reservation.time_slot.create');
const day = ref<TimeSlotIn['day_of_week']>(0);
const start = ref('');
const end = ref('');
const max = ref('10');
const maxCovers = ref('');
const failure = ref<ApiError | null>(null);

/** A typed count as the server takes it: a whole number, or what was typed for it to refuse; `null` empty. */
const number = (value: string): number | null => serverWhole(value) as number | null;

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    day.value = props.weekday;
    start.value = '';
    end.value = '';
    max.value = '10';
    maxCovers.value = '';
    failure.value = null;
  },
  { immediate: true },
);

async function save(): Promise<void> {
  failure.value = null;
  try {
    await create.run({
      day_of_week: day.value,
      start_time: isoTime(start.value),
      end_time: isoTime(end.value),
      max_reservations: number(max.value) ?? 10,
      max_covers: number(maxCovers.value),
    });
    open.value = false;
  } catch (error) {
    failure.value = error as ApiError;
  }
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="reservation-slot-form"
    size="sm"
    :title="$t('reservation.availability.slotForm.title')"
    :submit-label="$t('reservation.availability.slotForm.submit')"
    :pending="create.pending.value"
    :error="failure"
    :ranges="[['start_time', 'end_time'], ['day_of_week', 'start_time']]"
    :missing="missingOf({ start_time: start, end_time: end, max_reservations: !!number(max) })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="reservation-slot-form"
      >
        <ion-select
          data-testid="reservation-slot-form-day_of_week"
          name="day_of_week"
          :value="day"
          :label="$t('reservation.availability.slotForm.day')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          :error-text="fieldErrors.day_of_week"
          :class="{ 'ion-invalid': !!fieldErrors.day_of_week, 'ion-touched': !!fieldErrors.day_of_week }"
          @ion-change="day = Number($event.detail.value) as TimeSlotIn['day_of_week']"
        >
          <ion-select-option
            v-for="(name, index) in WEEKDAYS"
            :key="name"
            :value="index"
          >
            {{ t(`reservation.weekday.${name}`) }}
          </ion-select-option>
        </ion-select>
        <div class="reservation-slot-form__pair">
          <TimeField
            v-model="start"
            testid="reservation-slot-form-start_time"
            name="start_time"
            :label="$t('reservation.availability.slotForm.from')"
            required
            :error-text="fieldErrors.start_time"
          />
          <TimeField
            v-model="end"
            testid="reservation-slot-form-end_time"
            name="end_time"
            :label="$t('reservation.availability.slotForm.to')"
            required
            :error-text="fieldErrors.end_time"
          />
        </div>
        <div class="reservation-slot-form__pair">
          <DecimalInput
            whole
            testid="reservation-slot-form-max_reservations"
            name="max_reservations"
            :model-value="max"
            :label="$t('reservation.availability.slotForm.max')"
            :error-text="fieldErrors.max_reservations"
            @update:model-value="max = $event"
          />
          <DecimalInput
            whole
            testid="reservation-slot-form-max_covers"
            name="max_covers"
            :model-value="maxCovers"
            :label="$t('reservation.availability.slotForm.maxCovers')"
            :helper-text="$t('reservation.availability.slotForm.optional')"
            :error-text="fieldErrors.max_covers"
            @update:model-value="maxCovers = $event"
          />
        </div>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.reservation-slot-form {
  display: grid;
  gap: 14px;
}
.reservation-slot-form__pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
}
</style>
