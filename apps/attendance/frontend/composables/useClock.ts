// `useClock()`: what a time of the time clock is painted in, the reader's language and the business's zone, both live.
import { computed, type ComputedRef } from 'vue';

import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import type { Clock } from '../lib/time';
import { useLocale } from './useT';

export function useClock(): ComputedRef<Clock> {
  const locale = useLocale();
  const zone = useBusinessZone();
  return computed(() => ({ locale: locale.value, timeZone: zone.value }));
}
