import { ApiError } from '@erplora/ui/sdk';
import { ref } from 'vue';

import type { PublicBookingOut } from '../operations';

/**
 * Runs one change of a customer's booking through her personal link. It tracks whether the call is pending and
 * the refusal it got; a booking the server hands back goes to `done`.
 */
export function useLinkAction(done: (booking: PublicBookingOut) => void) {
  const pending = ref(false);
  const error = ref<ApiError | null>(null);

  async function run(call: () => Promise<PublicBookingOut>): Promise<void> {
    pending.value = true;
    error.value = null;
    try {
      done(await call());
    } catch (failure) {
      error.value = failure instanceof ApiError ? failure : new ApiError(0, 'client_error', String(failure));
    } finally {
      pending.value = false;
    }
  }

  return { pending, error, run };
}
