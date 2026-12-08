<script setup lang="ts">
// ONLINE_BOOKING-F14: the customer changes the time of her booking from her link. She picks a day and one of its
// free times, and confirming moves the booking there; the page keeps the same services and professional.
import { ChoiceButton, ChoiceGroup, FormModal } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';
import { IonInput, IonSpinner } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { dayOf, formatTime, timeOf } from '../../../appointment/frontend/lib/clock';
import { useLocale, useT } from '../composables/useT';
import type { PublicBookingOut, PublicSlotOut } from '../operations';

const props = defineProps<{
  booking: PublicBookingOut | null;
  token: string;
  pending: boolean;
  error: ApiError | null;
  /** The free times of a day, for the booking's services and professional (the public page's offer). */
  loadSlots: (day: string) => Promise<PublicSlotOut[]>;
}>();
const emit = defineEmits<{ confirm: [start: string] }>();
const open = defineModel<boolean>('open', { default: false });

const t = useT();
const locale = useLocale();
const day = ref('');
const slots = ref<PublicSlotOut[]>([]);
const loading = ref(false);
const loadFailed = ref(false);
const picked = ref<string | null>(null);

const clock = (moment: string): string => formatTime(timeOf(moment), locale.value);
const message = computed(() =>
  props.booking ? t('online_booking.door.reschedule.message', { number: props.booking.number }) : '',
);

async function loadDay(next: string): Promise<void> {
  day.value = next;
  picked.value = null;
  loading.value = true;
  loadFailed.value = false;
  try {
    slots.value = await props.loadSlots(next);
  } catch {
    slots.value = [];
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

// Each time the dialog opens it starts on the booking's own day, with nothing chosen.
watch(open, (isOpen) => {
  if (isOpen && props.booking) void loadDay(dayOf(props.booking.start));
});

function changeDay(value: unknown): void {
  const next = String(value ?? '');
  if (next && next !== day.value) void loadDay(next);
}

function confirm(): void {
  if (picked.value) emit('confirm', picked.value);
}
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="ob-reschedule"
    size="sm"
    :title="$t('online_booking.door.reschedule.title')"
    :submit-label="$t('online_booking.door.reschedule.confirm')"
    :cancel-label="$t('online_booking.door.reschedule.keep')"
    :pending="pending"
    :error="error"
    @submit="confirm"
  >
    <p>{{ message }}</p>
    <ion-input
      data-testid="ob-reschedule-day"
      type="date"
      :value="day"
      :label="$t('online_booking.door.reschedule.day')"
      label-placement="floating"
      fill="outline"
      mode="md"
      @ion-change="changeDay($event.detail.value)"
    />
    <p v-if="loading">
      <ion-spinner name="crescent" />
      {{ $t('online_booking.door.reschedule.loading') }}
    </p>
    <p
      v-else-if="loadFailed"
      role="alert"
    >
      {{ $t('online_booking.door.reschedule.loadFailed') }}
    </p>
    <p
      v-else-if="slots.length === 0"
      data-testid="ob-reschedule-none"
    >
      {{ $t('online_booking.door.reschedule.none') }}
    </p>
    <ChoiceGroup
      v-else
      :label="$t('online_booking.door.reschedule.times')"
    >
      <ChoiceButton
        v-for="(slot, index) in slots"
        :key="slot.start"
        :data-testid="`ob-reschedule-time-${index}`"
        :pressed="picked === slot.start"
        @click="picked = slot.start"
      >
        {{ clock(slot.start) }}
      </ChoiceButton>
    </ChoiceGroup>
  </FormModal>
</template>

