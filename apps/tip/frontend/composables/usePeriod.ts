// The period of a tips screen: «Today» to begin with, «7 days» or «30 days», counted back from the business's day on its
// clock, which turns at midnight by itself while the screen stays open. It is in the address (`period`), so a reload or a
// link opens the screen on it.
import { computed, type ComputedRef, type Ref } from 'vue';

import { type DayBounds, periodBounds } from '../../../sale/frontend/components/sales/period';
import { useAddressChoice } from '../../../../base/frontend/lib/address-choice';
import { useBusinessToday } from '../../../../base/frontend/lib/zone';

export const PERIODS = ['today', 'week', 'month'] as const;
export type Period = (typeof PERIODS)[number];

export interface TipPeriod {
  period: Readonly<Ref<Period>>;
  /** The business days it covers, both included. */
  bounds: ComputedRef<DayBounds>;
  /** The business's day, an ISO day: what the period counts back from. */
  today: Readonly<Ref<string>>;
  /** Moves to `value` when it is one of `PERIODS`. */
  pick: (value: unknown) => void;
}

export function usePeriod(): TipPeriod {
  const today = useBusinessToday();
  const period = useAddressChoice('period', PERIODS);
  const bounds = computed(() => periodBounds(period.value, today.value));
  function pick(value: unknown): void {
    if (PERIODS.includes(value as Period)) period.value = value as Period;
  }
  return { period, bounds, today, pick };
}
