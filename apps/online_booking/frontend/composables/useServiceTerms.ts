// What a service costs and lasts, as the customer reads it wherever the booking page tells it: «Desde 65,00 € · 30 min»,
// in the business's money (the public page's own, or the session's in the preview). What the business hides is left out.
import { inject } from 'vue';

import { formatMoney, useBusinessMoney } from '../../../appointment/frontend/lib/format';
import { useServicePrice } from '../../../service/frontend/composables/useServicePrice';
import { PUBLIC_DOOR } from '../lib/door';
import type { BookedServiceOut, PublicServiceOut } from '../../../../frontend/generated/operation-types/online_booking';
import { useLocale, useT } from './useT';

export function useServiceTerms(): (terms: Omit<BookedServiceOut, 'name'> & Partial<Pick<PublicServiceOut, 'duration_minutes'>>) => string {
  const t = useT();
  const locale = useLocale();
  const money = inject(PUBLIC_DOOR, null)?.money ?? useBusinessMoney();
  const servicePrice = useServicePrice();
  return ({ price, pricing_type, duration_minutes }) =>
    [
      price === null || pricing_type === null ? '' : servicePrice(formatMoney(price, locale.value, money.value), pricing_type),
      duration_minutes ? t('online_booking.preview.minutes', { n: duration_minutes }) : '',
    ]
      .filter(Boolean)
      .join(' · ');
}
