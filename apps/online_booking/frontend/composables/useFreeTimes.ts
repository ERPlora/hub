import { ApiError, type ApiClient } from '@erplora/ui/sdk';
import { computed, ref, watch } from 'vue';

import { dayOf, timeOf } from '../../../appointment/frontend/lib/clock';
import type { PublicSlotOut, PublicSlotsIn } from '../../../../frontend/generated/operation-types/online_booking';

/** A free time as `start` holds it and as the booking sends it: `YYYY-MM-DDTHH:MM` on the business's clock. */
export const wallOf = (moment: string): string => `${dayOf(moment)}T${timeOf(moment)}`;

/** The free times of what the customer asks for (`null` while it is not complete) and the one she chooses, `start`.
 *  Asking for something else starts over; `readAgain` keeps the times on screen meanwhile, and the chosen one if it is
 *  still free. */
export function useFreeTimes(api: Pick<ApiClient, 'call'>, wanted: () => PublicSlotsIn | null) {
  const asked = computed(wanted);
  const start = ref('');
  const slots = ref<PublicSlotOut[] | null>(null);
  const loading = ref(false);
  const error = ref<ApiError | null>(null);
  /** Only the last question is painted: an earlier one may be answered after it. */
  let last = 0;

  async function readAgain(): Promise<void> {
    const turn = ++last;
    let free: PublicSlotOut[] | null = null;
    let failed: ApiError | null = null;
    try {
      if (asked.value) free = (await api.call('online_booking.public.slots', asked.value)).slots;
    } catch (failure) {
      failed = failure instanceof ApiError ? failure : new ApiError(0, 'client_error', String(failure));
    }
    if (turn !== last) return;
    slots.value = free;
    error.value = failed;
    loading.value = false;
    if (!free?.some((slot) => wallOf(slot.start) === start.value)) start.value = '';
  }

  watch(asked, (now) => {
    start.value = '';
    slots.value = null;
    error.value = null;
    loading.value = now !== null;
    void readAgain();
  });

  return { start, slots, loading, error, readAgain };
}
