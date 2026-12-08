import type { ApiClient } from '@erplora/ui/sdk';
import { toValue, type MaybeRefOrGetter } from 'vue';

import type { PublicBookingOut } from '../operations';
import { useLinkAction } from './useLinkAction';

/** The customer moves her booking to another free time with its personal link, on her link's page. */
export function useRescheduleByLink(
  api: Pick<ApiClient, 'call'>,
  token: MaybeRefOrGetter<string>,
  moved: (booking: PublicBookingOut) => void,
) {
  const action = useLinkAction(moved);

  function reschedule(start: string): Promise<void> {
    return action.run(() => api.call('online_booking.public.reschedule', { token: toValue(token), start }));
  }

  return { pending: action.pending, error: action.error, reschedule };
}
