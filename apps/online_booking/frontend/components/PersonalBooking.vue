<script setup lang="ts">
import { InlineFeedback } from '@erplora/ui/components';
import { ApiError } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, inject, onMounted, ref } from 'vue';

import PublicHeader from '../../../../base/frontend/components/PublicHeader.vue';
import { useCancelByLink } from '../composables/useCancelByLink';
import { useRescheduleByLink } from '../composables/useRescheduleByLink';
import { PUBLIC_DOOR } from '../lib/door';
import type { PublicBookingOut, PublicSlotOut } from '../operations';
import BookingResult from './BookingResult.vue';

const props = defineProps<{ token: string }>();
const door = inject(PUBLIC_DOOR);
if (!door) throw new Error('PersonalBooking needs the public door');
const api = door.api;

const seen = ref<PublicBookingOut | null>(null);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
const notFound = computed(() => loadError.value?.code === 'online_booking.booking_not_found');

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = null;
  try {
    seen.value = await api.call('online_booking.public.booking', { token: props.token });
  } catch (failure) {
    seen.value = null;
    loadError.value = failure instanceof ApiError ? failure : new ApiError(0, 'client_error', String(failure));
  } finally {
    loading.value = false;
  }
}

const { pending: cancelling, error: cancelError, cancel } = useCancelByLink(api, () => props.token, (booking) => {
  seen.value = booking;
});

const { pending: moving, error: moveError, reschedule } = useRescheduleByLink(api, () => props.token, (booking) => {
  seen.value = booking;
});

/** The free times of a day for the booking's own services and professional, as the public page offers them. */
async function loadSlots(day: string): Promise<PublicSlotOut[]> {
  const booking = seen.value;
  if (!booking) return [];
  const offer = await api.call('online_booking.public.slots', {
    service_ids: booking.service_ids,
    date: day,
    staff_id: booking.staff_id ?? undefined,
  });
  return offer.slots;
}

onMounted(load);
</script>

<template>
  <AppPage
    :title="$t('online_booking.door.title')"
    content-layout="detail"
  >
    <div data-testid="ob-personal">
      <PublicHeader
        v-if="seen && (seen.business_name || seen.logo_url)"
        class="ion-margin-bottom"
        :business-name="seen.business_name"
        :logo-url="seen.logo_url"
        testid="ob-preview"
      />
      <p
        v-if="loading"
        data-testid="ob-personal-loading"
        role="status"
      >
        <ion-spinner name="crescent" />
        {{ $t('online_booking.door.loadingBooking') }}
      </p>
      <InlineFeedback
        v-else-if="loadError"
        :tone="notFound ? 'warning' : 'danger'"
        data-testid="ob-personal-error"
        role="alert"
      >
        {{ loadError.message }}
        <template
          v-if="!notFound"
          #actions
        >
          <ion-button
            fill="clear"
            @click="load"
          >
            {{ $t('online_booking.live.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <BookingResult
        v-else-if="seen"
        :booked="null"
        :seen="seen"
        :pending="cancelling || moving"
        error=""
        :token="token"
        :cancel-error="cancelError"
        :reschedule-error="moveError"
        :load-slots="loadSlots"
        personal
        @cancel="cancel"
        @reschedule="reschedule"
      />
    </div>
  </AppPage>
</template>
