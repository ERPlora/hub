import type { ApiClient } from '@erplora/ui/sdk';
import { toValue, type MaybeRefOrGetter } from 'vue';

import type { PublicBookingOut } from '../operations';
import { useLinkAction } from './useLinkAction';

/** The customer cancels her booking with its personal link, the same call on the booking page and on her link's page. */
export function useCancelByLink(
  api: Pick<ApiClient, 'call'>,
  token: MaybeRefOrGetter<string>,
  cancelled: (booking: PublicBookingOut) => void,
) {
  const action = useLinkAction(cancelled);

  function cancel(reason: string): Promise<void> {
    return action.run(() => api.call('online_booking.public.cancel', { token: toValue(token), reason }));
  }

  return { pending: action.pending, error: action.error, cancel };
}
