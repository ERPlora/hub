<script setup lang="ts">
// RESERVATION-F02: «Add blocked date» — the Date (the day on screen first), the Reason and «Whole day»
// (on); off, From and Until (both included), the old API's window that now has a screen. «Block date».
// A date already blocked at that time goes on top and under the date.
import { DateField, FormModal, isoTime, missingOf, TimeField } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { IonInput, IonToggle } from '@ionic/vue';
import { ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import type { BlockedDateIn } from '../../../../frontend/generated/operation-types/reservation';

const props = defineProps<{ day: string }>();
const open = defineModel<boolean>('open', { default: false });

const canDismiss = useUnsavedFormOnOpen('reservation-blocked-form', () => ({ date: date.value, reason: reason.value, wholeDay: wholeDay.value, from: from.value, until: until.value }), open);

const create = useCommand('reservation.blocked_date.create');
const date = ref('');
const reason = ref('');
const wholeDay = ref(true);
const from = ref('');
const until = ref('');
const failure = ref<ApiError | null>(null);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    date.value = props.day;
    reason.value = '';
    wholeDay.value = true;
    from.value = '';
    until.value = '';
    failure.value = null;
  },
  { immediate: true },
);

async function save(): Promise<void> {
  failure.value = null;
  const block: BlockedDateIn = { date: date.value, reason: reason.value.trim(), is_full_day: wholeDay.value };
  if (!wholeDay.value) {
    block.blocked_from = isoTime(from.value);
    block.blocked_until = isoTime(until.value);
  }
  try {
    await create.run(block);
    open.value = false;
  } catch (error) {
    failure.value = error as ApiError;
  }
}

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="reservation-blocked-form"
    size="sm"
    :title="$t('reservation.availability.blockedForm.title')"
    :submit-label="$t('reservation.availability.blockedForm.submit')"
    :pending="create.pending.value"
    :error="failure"
    :ranges="[['blocked_from', 'blocked_until'], ['date', 'is_full_day', 'blocked_from']]"
    :missing="missingOf({ date, blocked_from: wholeDay || from, blocked_until: wholeDay || until })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="reservation-blocked-form"
      >
        <DateField
          v-model="date"
          testid="reservation-blocked-form-date"
          name="date"
          :label="$t('reservation.availability.blockedForm.date')"
          required
          :error-text="fieldErrors.date"
        />
        <ion-input
          data-testid="reservation-blocked-form-reason"
          :value="reason"
          :label="$t('reservation.availability.blockedForm.reason')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="200"
          @ion-input="reason = text($event.detail.value)"
        />
        <ion-toggle
          data-testid="reservation-blocked-form-is_full_day"
          name="is_full_day"
          label-placement="end"
          justify="start"
          :checked="wholeDay"
          @ion-change="wholeDay = $event.detail.checked"
        >
          {{ $t('reservation.availability.blockedForm.wholeDay') }}
        </ion-toggle>
        <div
          v-if="!wholeDay"
          class="reservation-blocked-form__pair"
        >
          <TimeField
            v-model="from"
            testid="reservation-blocked-form-blocked_from"
            name="blocked_from"
            :label="$t('reservation.availability.blockedForm.from')"
            required
            :error-text="fieldErrors.blocked_from"
          />
          <TimeField
            v-model="until"
            testid="reservation-blocked-form-blocked_until"
            name="blocked_until"
            :label="$t('reservation.availability.blockedForm.to')"
            required
            :error-text="fieldErrors.blocked_until"
          />
        </div>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.reservation-blocked-form {
  display: grid;
  gap: 14px;
}
.reservation-blocked-form__pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
}
</style>
